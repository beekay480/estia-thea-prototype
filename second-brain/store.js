/*
 * store.js — makes the brain writable.
 *
 * knowledge.js is the seed shipped with the app. Everything Brian adds or edits
 * lives in an overlay in localStorage and is merged over that seed IN PLACE, so
 * brain.js and ui.js keep their existing `window.BRAIN` reference and need no
 * knowledge of where a given entry came from.
 *
 * Storage is per-device and per-browser. That is a real limitation, not a
 * detail: the app says so plainly and pushes Brian to export. Export produces a
 * JSON file that can be imported on another device, or handed to a developer to
 * bake into knowledge.js so it becomes canonical for everyone.
 */
(function () {
  'use strict';

  var KEY = 'brain.store.v2';
  var LISTS = ['ventures', 'doctrine', 'decisions', 'plays', 'synergies'];

  // Snapshot the shipped knowledge before any overlay touches it.
  var SEED = JSON.parse(JSON.stringify(window.BRAIN));

  var memoryOnly = false;   // set when localStorage is unavailable (private mode)
  var overlay = read();

  function blank() {
    var o = { version: 2, updated: null };
    LISTS.forEach(function (k) { o[k] = []; });
    return o;
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var parsed = JSON.parse(raw);
      var o = blank();
      LISTS.forEach(function (k) { if (Array.isArray(parsed[k])) o[k] = parsed[k]; });
      o.updated = parsed.updated || null;
      return o;
    } catch (e) {
      memoryOnly = true;
      return blank();
    }
  }

  function persist() {
    overlay.updated = today();
    try {
      localStorage.setItem(KEY, JSON.stringify(overlay));
      memoryOnly = false;
    } catch (e) {
      // Quota, private mode, blocked site data. Keep working in memory and let
      // the UI warn — silently dropping Brian's input would be much worse.
      memoryOnly = true;
    }
    apply();
    return !memoryOnly;
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* Rebuild a live array in place: seed entries first (overridden where an
     overlay entry shares an id), then genuinely new entries. */
  function mergeInto(target, seedList, customList) {
    var byId = {};
    customList.forEach(function (c) { if (c && c.id) byId[c.id] = c; });

    var merged = [];
    var used = {};
    seedList.forEach(function (s) {
      if (byId[s.id]) {
        var o = byId[s.id];
        o.custom = true;
        o.overrides = true;
        merged.push(o);
        used[s.id] = 1;
      } else {
        merged.push(s);
      }
    });
    customList.forEach(function (c) {
      if (c && c.id && !used[c.id]) {
        c.custom = true;
        c.overrides = false;
        merged.push(c);
      }
    });

    target.length = 0;
    merged.forEach(function (m) { target.push(m); });
  }

  function apply() {
    LISTS.forEach(function (k) {
      if (!Array.isArray(window.BRAIN[k])) window.BRAIN[k] = [];
      mergeInto(window.BRAIN[k], SEED[k] || [], overlay[k] || []);
    });
    // Decisions read newest first everywhere they surface.
    window.BRAIN.decisions.sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    window.BRAIN.meta.updated = overlay.updated || SEED.meta.updated;
  }

  /* ---------------------------------------------------------------- */

  function slug(text, prefix) {
    var base = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '').slice(0, 32) || 'item';
    return (prefix ? prefix + '-' : '') + base + '-' + Math.random().toString(36).slice(2, 6);
  }

  function upsert(kind, entry) {
    if (LISTS.indexOf(kind) === -1) throw new Error('unknown kind: ' + kind);
    if (!entry.id) entry.id = slug(entry.name || entry.title || entry.subject, kind.slice(0, 3));
    var list = overlay[kind];
    var i = -1;
    list.forEach(function (x, ix) { if (x.id === entry.id) i = ix; });
    if (i > -1) list[i] = entry; else list.push(entry);
    return persist() ? entry : entry;
  }

  /* Removing a seed entry is not supported — the shipped knowledge is the
     baseline. Only Brian's own additions and overrides can be removed, and
     removing an override restores the seed version rather than deleting it. */
  function remove(kind, id) {
    var list = overlay[kind] || [];
    var before = list.length;
    overlay[kind] = list.filter(function (x) { return x.id !== id; });
    if (overlay[kind].length === before) return false;
    persist();
    return true;
  }

  function isSeed(kind, id) {
    return (SEED[kind] || []).some(function (x) { return x.id === id; });
  }

  function stats() {
    var s = { memoryOnly: memoryOnly, updated: overlay.updated, added: 0, overridden: 0 };
    LISTS.forEach(function (k) {
      (overlay[k] || []).forEach(function (x) {
        if (isSeed(k, x.id)) s.overridden++; else s.added++;
      });
    });
    s.decisions = (window.BRAIN.decisions || []).length;
    return s;
  }

  function exportJSON() {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      note: "Brian's Second Brain — additions and edits made on this device. Import on another device, or hand to a developer to bake into knowledge.js so it becomes canonical for everyone.",
      seedVersion: SEED.meta.version,
      overlay: overlay
    }, null, 2);
  }

  function importJSON(text) {
    var parsed = JSON.parse(text);
    var incoming = parsed.overlay || parsed;
    var next = blank();
    var counts = { added: 0, replaced: 0 };
    LISTS.forEach(function (k) {
      if (!Array.isArray(incoming[k])) return;
      incoming[k].forEach(function (item) {
        if (!item || !item.id) return;
        next[k].push(item);
      });
    });
    // Merge onto what is already here rather than wiping it.
    LISTS.forEach(function (k) {
      var existing = overlay[k] || [];
      next[k].forEach(function (item) {
        var i = -1;
        existing.forEach(function (x, ix) { if (x.id === item.id) i = ix; });
        if (i > -1) { existing[i] = item; counts.replaced++; }
        else { existing.push(item); counts.added++; }
      });
      overlay[k] = existing;
    });
    persist();
    return counts;
  }

  function reset() {
    overlay = blank();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
    apply();
  }

  apply();

  window.STORE = {
    upsert: upsert,
    remove: remove,
    isSeed: isSeed,
    stats: stats,
    exportJSON: exportJSON,
    importJSON: importJSON,
    reset: reset,
    slug: slug,
    today: today,
    lists: LISTS
  };
})();
