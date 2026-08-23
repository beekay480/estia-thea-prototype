/**
 * CMS & media.
 *
 * Acceptance proof: "Mobile article with optimised media publishes, unpublishes
 * and logs all transitions."
 *
 * The state machine is explicit and every transition writes an audit event, because
 * `content.publish` is one of the permissions the spec insists is separable from
 * drafting.
 */

export const CONTENT_STATES = ['draft', 'scheduled', 'published', 'archived'];

const TRANSITIONS = {
  draft: ['scheduled', 'published', 'archived'],
  scheduled: ['published', 'draft', 'archived'],
  published: ['draft', 'archived'],   // draft = unpublish
  archived: ['draft']
};

export class ContentWorkflowError extends Error {}

export function canTransition(from, to) {
  return (TRANSITIONS[from] ?? []).includes(to);
}

export function createDraft(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.draft');
  const errors = validateContent(draft);
  if (errors.length) throw new ContentWorkflowError(errors.join(' '));

  const item = scope.insert('contentItems', {
    type: draft.type ?? 'article',
    slug: draft.slug || slugify(draft.title),
    title: draft.title.trim(),
    standfirst: draft.standfirst?.trim() ?? '',
    body: draft.body,
    heroAssetId: draft.heroAssetId ?? null,
    videoEmbedId: draft.videoEmbedId ?? null,
    tags: draft.tags ?? [],
    authorName: draft.authorName ?? session.name ?? session.email ?? 'Club editor',
    state: 'draft',
    publishedAt: null,
    scheduledFor: null,
    history: [{ state: 'draft', at: store.clock.iso(), by: session.email ?? session.role }]
  });
  scope.audit('content.created', { contentId: item.id, type: item.type, title: item.title });
  return item;
}

export function updateDraft(store, session, tenantId, contentId, patch) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.draft');
  const item = scope.require('contentItems', contentId);
  if (!item) throw new ContentWorkflowError('Content not found');
  if (item.state === 'published' && !scope.can('content.publish')) {
    throw new ContentWorkflowError('Editing live content requires the publish permission');
  }
  const next = { ...patch };
  if (patch.title) next.title = patch.title.trim();
  if (patch.body !== undefined) {
    const errors = validateContent({ title: next.title ?? item.title, body: patch.body });
    if (errors.length) throw new ContentWorkflowError(errors.join(' '));
  }
  const updated = scope.update('contentItems', contentId, next);
  scope.audit('content.updated', { contentId, fields: Object.keys(patch) });
  return updated;
}

/**
 * Every state change goes through here so nothing can move without an audit row.
 */
export function transition(store, session, tenantId, contentId, to, { scheduledFor = null } = {}) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.publish'); // publish/unpublish/schedule/archive are one privilege
  const item = scope.require('contentItems', contentId);
  if (!item) throw new ContentWorkflowError('Content not found');
  if (!CONTENT_STATES.includes(to)) throw new ContentWorkflowError(`Unknown state: ${to}`);
  if (item.state === to) return item;
  if (!canTransition(item.state, to)) {
    throw new ContentWorkflowError(`Cannot move ${item.state} → ${to}`);
  }
  if (to === 'scheduled') {
    if (!scheduledFor) throw new ContentWorkflowError('A scheduled item needs a publish time');
    if (Date.parse(scheduledFor) <= store.clock.now()) {
      throw new ContentWorkflowError('Schedule time must be in the future');
    }
  }
  const patch = {
    state: to,
    scheduledFor: to === 'scheduled' ? scheduledFor : null,
    publishedAt: to === 'published' ? store.clock.iso() : (to === 'archived' ? item.publishedAt : null),
    history: [...(item.history ?? []), { state: to, at: store.clock.iso(), by: session.email ?? session.role }]
  };
  const updated = scope.update('contentItems', contentId, patch);
  scope.audit(`content.${to}`, { contentId, title: item.title, from: item.state, to, scheduledFor });
  return updated;
}

/** Runs on load and on a timer: scheduled items become published when due. */
export function releaseScheduled(store, session, tenantId) {
  const scope = store.scoped(session, tenantId);
  const due = scope.list('contentItems', (c) => c.state === 'scheduled' && Date.parse(c.scheduledFor) <= store.clock.now());
  for (const item of due) {
    scope.update('contentItems', item.id, {
      state: 'published',
      publishedAt: store.clock.iso(),
      scheduledFor: null,
      history: [...(item.history ?? []), { state: 'published', at: store.clock.iso(), by: 'scheduler' }]
    });
    scope.audit('content.published', { contentId: item.id, title: item.title, via: 'scheduler' });
  }
  return due.length;
}

// ------------------------------------------------------------------- media

export const MAX_IMAGE_BYTES = 400 * 1024;

/**
 * Media intake. Alt text is mandatory (WCAG 2.2 AA is a launch target) and a
 * focal point is stored so the same asset crops correctly at 320px and on desktop.
 */
export function addMediaAsset(store, session, tenantId, asset) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.draft');
  if (!asset.alt || asset.alt.trim().length < 4) {
    throw new ContentWorkflowError('Alt text is required on every image.');
  }
  const originalBytes = asset.bytes ?? 0;
  const compressed = compressionPlan(originalBytes, asset.width ?? 1600);
  const record = scope.insert('mediaAssets', {
    kind: asset.kind ?? 'image',
    url: asset.url,
    alt: asset.alt.trim(),
    credit: asset.credit ?? '',
    width: asset.width ?? null,
    height: asset.height ?? null,
    focalPoint: asset.focalPoint ?? { x: 0.5, y: 0.4 },
    originalBytes,
    ...compressed
  });
  scope.audit('media.added', { assetId: record.id, kind: record.kind, savedBytes: compressed.savedBytes });
  return record;
}

/**
 * Low-bandwidth behaviour is a product principle, so the derivative plan is data
 * the renderer reads, not a hidden implementation detail.
 */
export function compressionPlan(originalBytes, width) {
  const widths = [320, 640, 1024, 1600].filter((w) => w <= Math.max(320, width));
  const deliveredBytes = Math.min(originalBytes || MAX_IMAGE_BYTES, MAX_IMAGE_BYTES);
  return {
    derivatives: widths.map((w) => ({ width: w, format: 'webp' })),
    deliveredBytes,
    savedBytes: Math.max(0, (originalBytes || 0) - deliveredBytes),
    loading: 'lazy'
  };
}

// ------------------------------------------------------------- sanitisation

const ALLOWED_TAGS = new Set(['P', 'BR', 'STRONG', 'EM', 'UL', 'OL', 'LI', 'H2', 'H3', 'BLOCKQUOTE', 'A', 'FIGURE', 'FIGCAPTION']);

/**
 * Server-equivalent sanitiser. The spec forbids uncontrolled user-generated
 * content and requires published items to be "sanitised"; editor HTML is the one
 * place markup enters the system, so it is filtered against an allow-list here
 * rather than trusted at render time.
 */
export function sanitiseHtml(html) {
  let out = String(html ?? '');
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/<\s*(script|style|iframe|object|embed|form|input|link|meta)\b[\s\S]*?(<\/\s*\1\s*>|$)/gi, '');
  out = out.replace(/<\/?([a-z0-9]+)((?:\s+[^<>]*)?)\/?>/gi, (match, tag, attrs) => {
    if (!ALLOWED_TAGS.has(tag.toUpperCase())) return '';
    if (match.startsWith('</')) return `</${tag.toLowerCase()}>`;
    if (tag.toLowerCase() === 'a') {
      const href = /href\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? '';
      const safe = /^(https?:|mailto:|\/|#)/i.test(href) ? href : '#';
      return `<a href="${escapeAttr(safe)}" rel="noopener noreferrer nofollow">`;
    }
    return `<${tag.toLowerCase()}>`;
  });
  return out;
}

export function validateContent(draft) {
  const errors = [];
  if (!draft.title || draft.title.trim().length < 3) errors.push('A title of at least 3 characters is required.');
  if (!draft.body || stripTags(draft.body).trim().length < 20) errors.push('The body needs at least 20 characters of text.');
  return errors;
}

export function stripTags(html) {
  return String(html ?? '').replace(/<[^>]*>/g, ' ');
}

export function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'untitled';
}

export function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function readingMinutes(body) {
  const words = stripTags(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
