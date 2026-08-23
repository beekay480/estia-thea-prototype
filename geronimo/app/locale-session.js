/**
 * The locale a visitor chose, per club.
 *
 * Per club rather than global for the same reason the fan session is: a supporter
 * who reads one club's site in French has said nothing about another's, and the
 * clubs are separate controllers.
 */

const KEY = 'geronimo.locale.v1';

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
    /* private mode — the choice lasts for this visit only */
  }
}

export const localeChoice = {
  get(tenantId) {
    return read()[tenantId] ?? null;
  },
  set(tenantId, locale) {
    const all = read();
    all[tenantId] = locale;
    write(all);
  },
  clear(tenantId) {
    const all = read();
    delete all[tenantId];
    write(all);
  }
};

/** What the browser asks for, best first. */
export function acceptedLanguages() {
  return Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language].filter(Boolean);
}
