/**
 * Which fan is signed in, per club.
 *
 * Deliberately per-tenant: a supporter signed in at one club is not signed in at
 * another. A shared cross-club session would quietly build the network-wide fan
 * graph that section 7 says needs a legal basis and a contract first.
 */

const KEY = 'geronimo.fan.v1';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

function write(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* private mode — the session simply will not survive a reload */
  }
}

export const fanSession = {
  get(tenantId) {
    return read()[tenantId] ?? null;
  },
  set(tenantId, fan) {
    const all = read();
    all[tenantId] = fan;
    write(all);
  },
  clear(tenantId) {
    const all = read();
    delete all[tenantId];
    write(all);
  },
  clearAll() {
    write({});
  }
};

/** Per-visit state: sponsor frequency capping and the open cart. */
export const visitState = {
  seen: {},
  cartByTenant: {},
  reset() {
    this.seen = {};
    this.cartByTenant = {};
  }
};
