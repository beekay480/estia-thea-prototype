/**
 * Rendering helpers.
 *
 * `html` is a tagged template that escapes every interpolation by default. Markup
 * that is already trusted (sanitised article bodies, nested fragments) is wrapped
 * in `raw()`. Escaping-by-default rather than by-remembering is what keeps club
 * content, sponsor copy and fan-supplied strings from becoming an injection route.
 */

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const RAW = Symbol('raw');

export function raw(value) {
  return { [RAW]: true, value: String(value ?? '') };
}

function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (typeof value === 'object' && value[RAW]) return value.value;
  return escapeHtml(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i += 1) out += render(values[i]) + strings[i + 1];
  return raw(out);
}

/** Turn a fragment into a real DOM node. */
export function toNode(fragment) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = fragment[RAW] ? fragment.value : String(fragment);
  return wrapper;
}

export function setHtml(target, fragment) {
  target.innerHTML = fragment && fragment[RAW] ? fragment.value : String(fragment ?? '');
  return target;
}

// ------------------------------------------------------------- formatting

export function formatMoney(minor, currency = 'USD') {
  const value = (minor ?? 0) / 100;
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency, maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-GB').format(value ?? 0);
}

export function formatDate(iso, { withTime = false, timezone = undefined } = {}) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone };
  if (withTime) Object.assign(options, { hour: '2-digit', minute: '2-digit' });
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

export function formatTime(iso, timezone = undefined) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(iso));
}

export function relativeTime(iso, nowMs) {
  if (!iso) return '—';
  const diff = Date.parse(iso) - nowMs;
  const abs = Math.abs(diff);
  const units = [
    ['year', 365 * 24 * 3600e3], ['month', 30 * 24 * 3600e3], ['day', 24 * 3600e3],
    ['hour', 3600e3], ['minute', 60e3]
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) {
      return new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' }).format(Math.round(diff / ms), unit);
    }
  }
  return 'just now';
}

export function pluralise(n, singular, plural = `${singular}s`) {
  return `${formatNumber(n)} ${n === 1 ? singular : plural}`;
}

export function initials(name) {
  return String(name || '')
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map((w) => w[0].toUpperCase()).join('');
}

/** Deterministic gradient stand-in so the demo needs no binary image assets. */
export function gradientFor(seed, primary = '#0b6e4f', secondary = '#0b1220') {
  let hash = 0;
  for (let i = 0; i < String(seed).length; i += 1) hash = (hash * 31 + String(seed).charCodeAt(i)) >>> 0;
  const angle = hash % 360;
  return `linear-gradient(${angle}deg, ${primary} 0%, ${secondary} 100%)`;
}

// ------------------------------------------------------------- interaction

/**
 * Delegated click handling. Views declare intent with `data-action`, which keeps
 * every handler in one place per view and survives re-renders without rebinding.
 */
export function onAction(root, handlers) {
  const listener = (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    const handler = handlers[target.dataset.action];
    if (!handler) return;
    event.preventDefault();
    handler(target, event);
  };
  root.addEventListener('click', listener);
  return () => root.removeEventListener('click', listener);
}

export function onSubmit(root, handlers) {
  const listener = (event) => {
    const form = event.target.closest('form[data-form]');
    if (!form || !root.contains(form)) return;
    const handler = handlers[form.dataset.form];
    if (!handler) return;
    event.preventDefault();
    handler(Object.fromEntries(new FormData(form)), form);
  };
  root.addEventListener('submit', listener);
  return () => root.removeEventListener('submit', listener);
}

export function onChange(root, handlers) {
  const listener = (event) => {
    const target = event.target.closest('[data-change]');
    if (!target || !root.contains(target)) return;
    const handler = handlers[target.dataset.change];
    if (handler) handler(target, event);
  };
  root.addEventListener('change', listener);
  return () => root.removeEventListener('change', listener);
}

/** Transient status message. Announced to assistive tech via the live region. */
export function toast(message, kind = 'info') {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const node = document.createElement('div');
  node.className = `toast toast--${kind}`;
  node.textContent = message;
  host.appendChild(node);
  setTimeout(() => node.classList.add('toast--out'), 3600);
  setTimeout(() => node.remove(), 4200);
}

/** Browser download for report exports. */
export function downloadFile(filename, contents, type = 'text/csv') {
  const blob = new Blob([contents], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
