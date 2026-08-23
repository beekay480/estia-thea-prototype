/**
 * Persistence adapters.
 *
 * The store never touches a storage API directly. In the browser the demo tenant
 * persists to localStorage; in Node (tests, CI) it runs in memory. A real
 * deployment swaps in a Postgres adapter with row-level security without the
 * application layer changing — the spec's adapter-pattern requirement.
 */

export class MemoryPersistence {
  constructor(initial = null) {
    this.snapshot = initial ? structuredClone(initial) : null;
  }
  /** Cloned on the way out, so a loaded database is never aliased to the snapshot. */
  load() {
    return this.snapshot ? structuredClone(this.snapshot) : null;
  }
  /**
   * Held by reference. This adapter lives in the same process as the store, so
   * cloning the whole database on every save buys nothing and costs O(rows) per
   * write — which turns a few thousand seed writes into quadratic work.
   */
  save(db) {
    this.snapshot = db;
  }
  clear() {
    this.snapshot = null;
  }
}

export class LocalStoragePersistence {
  constructor(key = 'geronimo.db.v1', storage = globalThis.localStorage) {
    this.key = key;
    this.storage = storage;
  }
  load() {
    try {
      const raw = this.storage.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  save(db) {
    try {
      this.storage.setItem(this.key, JSON.stringify(db));
    } catch {
      /* quota or private mode — the session still works, it just will not survive a reload */
    }
  }
  clear() {
    try {
      this.storage.removeItem(this.key);
    } catch {
      /* nothing to do */
    }
  }
}

/**
 * Chooses the right adapter for the runtime it finds itself in.
 *
 * Reading `localStorage` is not merely absent in some contexts — a browser with
 * site data blocked, or a sandboxed frame, throws on the property access itself.
 * A probe write is the only reliable test, and failing it is not an error: the
 * session simply will not survive a reload.
 */
export function defaultPersistence() {
  try {
    const probe = '__geronimo_probe__';
    globalThis.localStorage.setItem(probe, '1');
    globalThis.localStorage.removeItem(probe);
    return new LocalStoragePersistence();
  } catch {
    return new MemoryPersistence();
  }
}
