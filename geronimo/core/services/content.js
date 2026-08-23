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


// ------------------------------------------------------------------ video

/**
 * Video embeds and their rights record.
 *
 * The rights gate is enforced at playback by the video adapter, which refuses to
 * build a player without evidence. Authoring is deliberately permissive about
 * *saving* an incomplete record — a club often has the link before the paperwork —
 * but it never lets an incomplete record look publishable: `rightsState` reports
 * exactly what is missing, and the console shows that instead of a green tick.
 *
 * What authoring will not accept is a provider outside the approved list, or a
 * rights record that claims a window ending before it starts.
 */
export function addVideoEmbed(store, session, tenantId, draft, approvedProviders) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.publish');

  if (!draft.title || draft.title.trim().length < 3) {
    throw new ContentWorkflowError('A video needs a title of at least 3 characters.');
  }
  if (!approvedProviders.some((p) => p.key === draft.provider)) {
    throw new ContentWorkflowError(`"${draft.provider}" is not an approved provider. Geronimo embeds approved providers only.`);
  }
  const providerRef = extractProviderRef(draft.provider, draft.providerRef);
  if (!providerRef) {
    throw new ContentWorkflowError('Paste the video link or its id.');
  }

  const rights = buildRights(draft);
  const record = scope.insert('videoEmbeds', {
    title: draft.title.trim(),
    provider: draft.provider,
    providerRef,
    rights
  });
  scope.audit('video.added', {
    embedId: record.id, provider: record.provider,
    rightsEvidence: rights?.evidenceRef ?? null,
    rightsComplete: rightsState(record).complete
  });
  return record;
}

export function updateVideoRights(store, session, tenantId, embedId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.publish');
  const embed = scope.require('videoEmbeds', embedId);
  if (!embed) throw new ContentWorkflowError('Video not found');
  const rights = buildRights(draft);
  const updated = scope.update('videoEmbeds', embedId, { rights });
  scope.audit('video.rights_updated', {
    embedId, evidenceRef: rights?.evidenceRef ?? null, complete: rightsState(updated).complete
  });
  return updated;
}

export function removeVideoEmbed(store, session, tenantId, embedId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('content.publish');
  const embed = scope.require('videoEmbeds', embedId);
  if (!embed) return false;
  scope.remove('videoEmbeds', embedId);
  scope.audit('video.removed', { embedId, title: embed.title });
  return true;
}

function buildRights(draft) {
  const evidenceRef = String(draft.evidenceRef ?? '').trim();
  const holder = String(draft.holder ?? '').trim();
  const territories = splitList(draft.territories);
  const blackoutTerritories = splitList(draft.blackoutTerritories);
  const availableFrom = draft.availableFrom ? new Date(draft.availableFrom).toISOString() : null;
  const availableUntil = draft.availableUntil ? new Date(draft.availableUntil).toISOString() : null;

  if (availableFrom && availableUntil && Date.parse(availableUntil) <= Date.parse(availableFrom)) {
    throw new ContentWorkflowError('The rights window must end after it starts.');
  }
  for (const code of [...territories, ...blackoutTerritories]) {
    if (!/^[A-Z]{2}$|^WORLD$/.test(code)) {
      throw new ContentWorkflowError(`"${code}" is not a two-letter territory code or WORLD.`);
    }
  }
  const overlap = territories.filter((t) => blackoutTerritories.includes(t));
  if (overlap.length) {
    throw new ContentWorkflowError(`${overlap.join(', ')} is both licensed and blacked out — pick one.`);
  }

  // No fields at all means no rights record, which the adapter refuses to play.
  if (!evidenceRef && !holder && !territories.length && !availableFrom && !availableUntil) return null;

  return {
    evidenceRef,
    holder,
    territories,
    blackoutTerritories,
    availableFrom,
    availableUntil,
    minimumAge: Number(draft.minimumAge ?? 0) || 0,
    entitlement: String(draft.entitlement ?? '').trim() || null
  };
}

/** What is still missing before this video could lawfully play anywhere. */
export function rightsState(embed) {
  const missing = [];
  const rights = embed?.rights;
  if (!rights) return { complete: false, missing: ['a rights record'], rights: null };
  if (!rights.evidenceRef) missing.push('a rights evidence reference');
  if (!rights.holder) missing.push('the rights holder');
  if (!rights.territories?.length) missing.push('at least one licensed territory');
  if (!rights.availableFrom || !rights.availableUntil) missing.push('an availability window');
  return { complete: missing.length === 0, missing, rights };
}

/** Accepts a full watch URL or a bare id, because operators paste whichever they have. */
export function extractProviderRef(provider, input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return raw;

  try {
    const url = new URL(raw);
    if (provider === 'youtube') {
      if (url.hostname.includes('youtu.be')) return url.pathname.slice(1) || null;
      return url.searchParams.get('v') ?? url.pathname.split('/').filter(Boolean).pop() ?? null;
    }
    if (provider === 'vimeo' || provider === 'dailymotion') {
      return url.pathname.split('/').filter(Boolean).pop() ?? null;
    }
    return url.pathname.split('/').filter(Boolean).pop() ?? null;
  } catch {
    return null;
  }
}

function splitList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim().toUpperCase()).filter(Boolean);
  return String(value ?? '')
    .split(/[,\s]+/)
    .map((v) => v.trim().toUpperCase())
    .filter(Boolean);
}
