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

/*
 * Dates, numbers and money follow the locale being rendered, not the developer's.
 * The spec's localisation requirement is "Unicode, timezone/date/score formats" —
 * a translated page that still prints 13 Sept 2026 and 1,234 in every market has
 * only done half the job. The admin console renders in English and sets this back
 * to `en-GB`, so the two surfaces never bleed into each other.
 */
let formattingLocale = 'en-GB';

export function setFormattingLocale(intlTag) {
  formattingLocale = intlTag || 'en-GB';
}

export function currentFormattingLocale() {
  return formattingLocale;
}

export function formatMoney(minor, currency = 'USD') {
  const value = (minor ?? 0) / 100;
  try {
    return new Intl.NumberFormat(formattingLocale, { style: 'currency', currency, maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatNumber(value) {
  try {
    return new Intl.NumberFormat(formattingLocale).format(value ?? 0);
  } catch {
    return String(value ?? 0);
  }
}

export function formatDate(iso, { withTime = false, timezone = undefined } = {}) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone };
  if (withTime) Object.assign(options, { hour: '2-digit', minute: '2-digit' });
  try {
    return new Intl.DateTimeFormat(formattingLocale, options).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatTime(iso, timezone = undefined) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat(formattingLocale, { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function relativeTime(iso, nowMs) {
  if (!iso) return '—';
  const diff = Date.parse(iso) - nowMs;
  const abs = Math.abs(diff);
  const units = [
    ['year', 365 * 24 * 3600e3], ['month', 30 * 24 * 3600e3], ['day', 24 * 3600e3],
    ['hour', 3600e3], ['minute', 60e3]
  ];
  try {
    for (const [unit, ms] of units) {
      if (abs >= ms) {
        return new Intl.RelativeTimeFormat(formattingLocale, { numeric: 'auto' }).format(Math.round(diff / ms), unit);
      }
    }
    return new Intl.RelativeTimeFormat(formattingLocale, { numeric: 'auto' }).format(0, 'second');
  } catch {
    return '—';
  }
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

/**
 * True when the page is running inside another document's frame — a published
 * artifact, an embed, a preview pane. Such frames are sandboxed, and a sandbox
 * blocks any download the page starts itself, including blob and data URLs.
 */
export function isEmbedded() {
  try {
    return window.self !== window.top;
  } catch {
    return true; // a cross-origin parent throws on access, which is itself the answer
  }
}

/** Extensions a published artifact can save without the extended set enabled. */
const BASE_SAVE_EXTENSIONS = new Set(['txt', 'json', 'md', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'webm']);

/**
 * Hand a generated file to the user.
 *
 * Three routes, in order of how good the outcome is:
 *
 *   1. Published as an artifact — the host's save surface, via the `downloads`
 *      capability. The viewer confirms; a save is never silent.
 *   2. Any other framed context — a panel showing the export, selectable and
 *      copyable, because a sandbox blocks page-initiated downloads outright.
 *   3. Top level — an ordinary download.
 *
 * Never rejects: every route ends in either a saved file, a visible panel, or a
 * toast explaining what happened. An export button that appears to work and
 * silently does nothing is worse than one that admits it cannot.
 */
export async function downloadFile(filename, contents, type = 'text/csv') {
  try {
    const downloads = await window.claude?.use?.('downloads') ?? null;
    if (downloads) {
      const saved = await saveThroughHost(downloads, filename, contents);
      if (saved) return;
      return; // saveThroughHost has already reported the outcome
    }
  } catch {
    // The capability is unavailable or threw; fall through to the local routes.
  }

  if (isEmbedded()) {
    showExportPanel(filename, contents);
    return;
  }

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

/**
 * Offer the file through the host. CSV sits in the extended extension set, which
 * a given view may not have enabled; the contents are plain text either way, so a
 * refusal on that ground is retried once as .txt rather than lost.
 */
async function saveThroughHost(downloads, filename, contents) {
  const attempt = async (name) => {
    await downloads.save({ filename: name, data: contents });
    toast(`Saved ${name}.`, 'ok');
    return true;
  };

  try {
    return await attempt(filename);
  } catch (error) {
    const code = error?.code ?? 'unavailable';

    if (code === 'extension_not_enabled') {
      const extension = filename.split('.').pop()?.toLowerCase();
      if (!BASE_SAVE_EXTENSIONS.has(extension)) {
        const asText = `${filename.replace(/\.[^.]+$/, '')}.txt`;
        try {
          return await attempt(asText);
        } catch (retryError) {
          return reportSaveFailure(retryError?.code ?? 'unavailable', filename, contents);
        }
      }
    }
    return reportSaveFailure(code, filename, contents);
  }
}

function reportSaveFailure(code, filename, contents) {
  if (code === 'declined') {
    toast('Save cancelled.');
    return true;
  }
  if (code === 'rate_limited') {
    toast('A save prompt is already open. Finish that one, then try again.', 'warn');
    return true;
  }
  if (code === 'too_large') {
    toast('That export is too large to save. Narrow the date range and try again.', 'bad');
    return true;
  }
  // unavailable, not_granted, bad_request and the lifecycle codes: show the export
  // rather than leaving the user with nothing.
  showExportPanel(filename, contents);
  return true;
}

/** The embedded fallback: the file's contents, selectable and copyable. */
export function showExportPanel(filename, contents) {
  document.getElementById('exportPanel')?.remove();

  const dialog = document.createElement('dialog');
  dialog.id = 'exportPanel';

  const head = document.createElement('div');
  head.className = 'modal__head';
  const title = document.createElement('h2');
  title.textContent = filename;
  const note = document.createElement('p');
  note.className = 'tiny muted';
  note.style.margin = '4px 0 0';
  note.textContent = 'This view cannot save files directly. Here is the export in full — select it and copy, or open the page in its own tab to download it.';
  head.append(title, note);

  const body = document.createElement('div');
  body.className = 'modal__body';
  const field = document.createElement('textarea');
  field.readOnly = true;
  field.value = contents;
  field.className = 'mono';
  field.style.minHeight = '340px';
  field.style.whiteSpace = 'pre';
  body.append(field);

  const foot = document.createElement('div');
  foot.className = 'modal__foot';
  const copy = document.createElement('button');
  copy.textContent = 'Copy to clipboard';
  copy.addEventListener('click', async () => {
    field.select();
    try {
      await navigator.clipboard.writeText(contents);
      toast('Export copied to the clipboard.', 'ok');
    } catch {
      // Clipboard access can be refused in a sandbox; the text is selected either way.
      toast('Selected — press Ctrl/Cmd+C to copy.');
    }
  });
  const close = document.createElement('button');
  close.className = 'btn--subtle';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  foot.append(close, copy);

  dialog.append(head, body, foot);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  field.focus();
  field.select();
}
