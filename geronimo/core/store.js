/**
 * Tenant-aware data store.
 *
 * Spec gate (section 8, Tenant isolation): "Automated tests prove one club cannot
 * access another club's content, fans, campaigns, orders, analytics or users."
 *
 * The isolation rule implemented here is: a tenant-scoped read or write is always
 * filtered by the *session's* tenantId, never by a tenantId supplied by the caller.
 * `scoped(session)` returns a handle that has one tenant baked in, which is the only
 * way application code reaches tenant data. This mirrors the API requirement that
 * "no endpoint may infer tenant from client input alone".
 */

import { COLLECTIONS, COLLECTION_NAMES, ID_PREFIX, emptyDatabase } from './schema.js';
import { assertCan, can, isPlatformRole, AuthorizationError } from './rbac.js';
import { validateEvent } from './events.js';
import { defaultPersistence } from './adapters/persistence.js';

export class TenantIsolationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TenantIsolationError';
    this.code = 'CROSS_TENANT';
  }
}

export { AuthorizationError };

/** Injected so tests are deterministic and so latency measurements are testable. */
export class Clock {
  constructor(start = null) {
    this.fixed = start;
  }
  now() {
    return this.fixed === null ? Date.now() : this.fixed;
  }
  advance(ms) {
    if (this.fixed !== null) this.fixed += ms;
  }
  iso() {
    return new Date(this.now()).toISOString();
  }
}

export class Store {
  constructor({ persistence = defaultPersistence(), clock = new Clock(), seed = null } = {}) {
    this.persistence = persistence;
    this.clock = clock;
    this.listeners = new Set();
    this._idCounter = 0;

    const loaded = this.persistence.load();
    if (loaded && loaded._meta) {
      this.db = loaded;
      this._idCounter = loaded._meta.idCounter ?? 0;
    } else {
      this.db = seed ? structuredClone(seed) : emptyDatabase();
      this.db._meta = { version: 1, createdAt: this.clock.iso(), idCounter: this._idCounter };
      this._reindexIdCounter();
      this.persist({ immediate: true });
    }
  }

  // ---------------------------------------------------------------- lifecycle

  _reindexIdCounter() {
    let max = 0;
    for (const name of COLLECTION_NAMES) {
      for (const row of this.db[name] ?? []) {
        const n = Number(String(row.id ?? '').split('_').pop());
        if (Number.isFinite(n) && n > max) max = n;
      }
    }
    this._idCounter = max;
  }

  id(prefix = 'id') {
    this._idCounter += 1;
    return `${prefix}_${this._idCounter}`;
  }

  /**
   * Persist, coalesced.
   *
   * A single user action can produce a dozen writes (an order touches the order,
   * the stock, the fee ledger, an analytics event and an audit event). Serialising
   * the whole database once per write is O(rows) each time, which is slow enough
   * on a low-end Android to be felt. Instead the save is scheduled once and runs
   * at the end of the current task, so a burst of writes costs one save.
   */
  persist({ immediate = false } = {}) {
    this.db._meta.idCounter = this._idCounter;
    this.db._meta.updatedAt = this.clock.iso();
    if (immediate) {
      this._pendingSave = false;
      this.persistence.save(this.db);
      return;
    }
    if (this._pendingSave) return;
    this._pendingSave = true;
    queueMicrotask(() => {
      if (!this._pendingSave) return;
      this._pendingSave = false;
      this.db._meta.idCounter = this._idCounter;
      this.persistence.save(this.db);
    });
  }

  /** Force any coalesced save to land. Used before reading the database out. */
  flush() {
    this.persist({ immediate: true });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitChange() {
    this.persist();
    for (const fn of this.listeners) fn(this);
  }

  /** Backup / restore. The spec requires a restore test before paid launch. */
  exportBackup() {
    this.flush();
    return JSON.stringify(this.db, null, 2);
  }

  importBackup(json) {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    if (!parsed || !parsed._meta) throw new Error('Not a Geronimo backup: missing _meta');
    for (const name of COLLECTION_NAMES) {
      if (!Array.isArray(parsed[name])) parsed[name] = [];
    }
    this.db = parsed;
    this._reindexIdCounter();
    this.emitChange();
  }

  reset(seed) {
    this.db = seed ? structuredClone(seed) : emptyDatabase();
    this.db._meta = { version: 1, createdAt: this.clock.iso(), idCounter: 0 };
    this._reindexIdCounter();
    this.emitChange();
  }

  // ------------------------------------------------------- untenanted access
  // Reserved for the platform surfaces: tenant directory, plans, fan identities
  // that legitimately span clubs. Never called from public club rendering.

  _collection(name) {
    if (!COLLECTIONS[name]) throw new Error(`Unknown collection: ${name}`);
    if (!this.db[name]) this.db[name] = [];
    return this.db[name];
  }

  global(name) {
    if (COLLECTIONS[name]?.tenantScoped) {
      throw new TenantIsolationError(`${name} is tenant-scoped; use scoped(session).list('${name}')`);
    }
    return this._collection(name);
  }

  tenants() {
    return this._collection('tenants');
  }

  tenantById(id) {
    return this.tenants().find((t) => t.id === id) || null;
  }

  tenantBySlug(slug) {
    return this.tenants().find((t) => t.slug === slug) || null;
  }

  tenantByDomain(domain) {
    return this.tenants().find((t) => t.domain === domain || t.subdomain === domain) || null;
  }

  /**
   * Platform-wide read across tenants. Requires `platform.view` and a platform
   * role — the only legitimate route to cross-tenant data, and it is audited by
   * its callers rather than being available implicitly.
   */
  acrossTenants(session, name) {
    if (!isPlatformRole(session?.role)) {
      throw new TenantIsolationError('Cross-tenant reads require a platform-scoped role');
    }
    assertCan(session, 'platform.view');
    return this._collection(name).slice();
  }

  // ------------------------------------------------------------ tenant scope

  /**
   * The tenant handle. `tenantId` comes from the session for tenant roles. A
   * platform role must name the tenant it is acting on, and that choice is
   * recorded on every audit event it writes.
   */
  scoped(session, tenantId = null) {
    if (!session) throw new AuthorizationError('A session is required');
    let resolved;
    if (isPlatformRole(session.role)) {
      resolved = tenantId ?? session.tenantId ?? null;
      if (!resolved) throw new TenantIsolationError('A platform role must select a tenant');
    } else {
      if (!session.tenantId) throw new TenantIsolationError('Session has no tenant');
      if (tenantId && tenantId !== session.tenantId) {
        throw new TenantIsolationError(
          `Session for ${session.tenantId} may not act on ${tenantId}`
        );
      }
      resolved = session.tenantId;
    }
    return new TenantScope(this, session, resolved);
  }

  /**
   * Read-only scope for anonymous public visitors on a club site. It can reach
   * only the published surface of one tenant and can write only the analytics,
   * delivery and commerce rows a visitor legitimately creates.
   */
  publicScope(tenantId) {
    if (!this.tenantById(tenantId)) throw new TenantIsolationError(`No such tenant: ${tenantId}`);
    return new TenantScope(this, { role: 'public', tenantId, mfaVerified: false }, tenantId, true);
  }
}

const PUBLIC_WRITABLE = new Set([
  'analyticsEvents', 'deliveryEvents', 'carts', 'orders', 'feeLedger',
  'fanIdentities', 'clubFollows', 'preferences', 'consentEvents', 'suppressions',
  'dataRequests', 'notificationEvents', 'auditEvents'
]);

export class TenantScope {
  constructor(store, session, tenantId, isPublic = false) {
    this.store = store;
    this.session = session;
    this.tenantId = tenantId;
    this.isPublic = isPublic;
  }

  get tenant() {
    return this.store.tenantById(this.tenantId);
  }

  get clock() {
    return this.store.clock;
  }

  can(permission) {
    return this.isPublic ? false : can(this.session, permission, this.tenantId);
  }

  assert(permission) {
    if (this.isPublic) {
      throw new AuthorizationError(`Anonymous visitors cannot ${permission}`);
    }
    assertCan(this.session, permission, this.tenantId);
  }

  // ------------------------------------------------------------------ reads

  /** Every list is filtered by this scope's tenantId. There is no unfiltered path. */
  list(name, predicate = null) {
    const def = COLLECTIONS[name];
    if (!def) throw new Error(`Unknown collection: ${name}`);
    const rows = this.store._collection(name);
    const scopedRows = def.tenantScoped ? rows.filter((r) => r.tenantId === this.tenantId) : rows.slice();
    return predicate ? scopedRows.filter(predicate) : scopedRows;
  }

  find(name, predicate) {
    return this.list(name).find(predicate) || null;
  }

  get(name, id) {
    return this.find(name, (r) => r.id === id);
  }

  /**
   * Fetch by id, failing loudly if the row exists but belongs to another tenant.
   * A silent null would hide a broken link; a throw makes the isolation test meaningful.
   */
  require(name, id) {
    const row = this.store._collection(name).find((r) => r.id === id);
    if (!row) return null;
    if (COLLECTIONS[name].tenantScoped && row.tenantId !== this.tenantId) {
      throw new TenantIsolationError(`${name}/${id} belongs to another tenant`);
    }
    return row;
  }

  // ----------------------------------------------------------------- writes

  _guardWrite(name) {
    if (this.isPublic && !PUBLIC_WRITABLE.has(name)) {
      throw new AuthorizationError(`Anonymous visitors cannot write ${name}`);
    }
  }

  insert(name, row) {
    this._guardWrite(name);
    const def = COLLECTIONS[name];
    if (!def) throw new Error(`Unknown collection: ${name}`);
    const record = {
      id: row.id ?? this.store.id(ID_PREFIX[name] ?? 'row'),
      ...row,
      createdAt: row.createdAt ?? this.clock.iso()
    };
    if (def.tenantScoped) record.tenantId = this.tenantId; // caller cannot override
    this.store._collection(name).push(record);
    this.store.emitChange();
    return record;
  }

  update(name, id, patch) {
    this._guardWrite(name);
    const row = this.require(name, id);
    if (!row) throw new Error(`${name}/${id} not found`);
    Object.assign(row, patch, { updatedAt: this.clock.iso() });
    if (COLLECTIONS[name].tenantScoped) row.tenantId = this.tenantId;
    this.store.emitChange();
    return row;
  }

  remove(name, id) {
    this._guardWrite(name);
    const row = this.require(name, id);
    if (!row) return false;
    const rows = this.store._collection(name);
    rows.splice(rows.indexOf(row), 1);
    this.store.emitChange();
    return true;
  }

  /**
   * Reserve or release stock.
   *
   * Checkout has to decrement stock even when an anonymous visitor drives it, but
   * a visitor must never be able to edit the catalogue. This is the one narrow
   * bridge between those two facts: it touches `stock` and nothing else, and it
   * refuses to go negative, which is what "overselling controlled" rests on.
   */
  adjustStock(variantId, delta) {
    const variant = this.require('variants', variantId);
    if (!variant) throw new Error(`variants/${variantId} not found`);
    const next = (variant.stock ?? 0) + delta;
    if (next < 0) throw new Error(`Insufficient stock for ${variant.label}`);
    variant.stock = next;
    variant.updatedAt = this.clock.iso();
    this.store.emitChange();
    return variant;
  }

  // ------------------------------------------------- audit & analytics rails

  /**
   * Audit trail. Spec: "all privileged actions audited" and "audit trail for
   * publishing, match scoring, finance and user admin".
   */
  audit(action, detail = {}) {
    const record = {
      id: this.store.id('audit'),
      tenantId: this.tenantId,
      action,
      actorRole: this.session.role,
      actorId: this.session.userId ?? null,
      actorEmail: this.session.email ?? null,
      onBehalfOfPlatform: isPlatformRole(this.session.role),
      detail,
      at: this.clock.iso()
    };
    this.store._collection('auditEvents').push(record);
    this.store.emitChange();
    return record;
  }

  /** Analytics. Rejected unless the event and every property are in the dictionary. */
  track(name, props = {}) {
    const payload = { tenantId: this.tenantId, ...props, tenantId_: undefined };
    delete payload.tenantId_;
    validateEvent(name, payload);
    const record = {
      id: this.store.id('ev'),
      tenantId: this.tenantId,
      name,
      props: payload,
      at: this.clock.iso(),
      ts: this.clock.now()
    };
    this.store._collection('analyticsEvents').push(record);
    this.store.emitChange();
    return record;
  }
}
