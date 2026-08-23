/**
 * Sponsors, inventory, campaigns and delivery reporting.
 *
 * Acceptance proof: "Campaign serves only approved creative inside dates; report
 * exports by club/placement/date."
 *
 * `selectCreative` is the single ad-decision function. Everything the gate cares
 * about — approval state, flight dates, frequency and impression caps, category
 * exclusions — is decided there, and an unfilled request records *why* it was
 * unfilled so fill rate is diagnosable rather than merely low.
 */

export const CREATIVE_STATES = ['draft', 'pending_approval', 'approved', 'rejected'];

/**
 * Section 8: "gambling/betting excluded unless Brian explicitly changes the
 * non-goal after legal review." The exclusion lives in code, not in a policy doc.
 */
export const PROHIBITED_CATEGORIES = ['betting', 'gambling', 'casino', 'sports_betting', 'odds'];

export const SPONSOR_CATEGORIES = [
  'telecom', 'banking', 'fmcg', 'brewing_non_alcoholic', 'energy', 'retail',
  'apparel', 'transport', 'agriculture', 'health', 'education', 'fintech', 'other'
];

export class CommercialError extends Error {}

export function createSponsor(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('sponsor.manage');
  const category = String(draft.category ?? 'other').toLowerCase();
  if (PROHIBITED_CATEGORIES.includes(category)) {
    throw new CommercialError('Betting and gambling categories are an explicit non-goal and cannot be onboarded.');
  }
  const sponsor = scope.insert('sponsors', {
    name: draft.name.trim(),
    category,
    contactName: draft.contactName ?? '',
    contactEmail: draft.contactEmail ?? '',
    logoText: draft.logoText ?? draft.name.trim(),
    colour: draft.colour ?? '#1f2937',
    revenueSharePct: Number(draft.revenueSharePct ?? 30), // Geronimo share of net
    status: 'active'
  });
  scope.audit('sponsor.created', { sponsorId: sponsor.id, name: sponsor.name, category });
  return sponsor;
}

export function createCampaign(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('sponsor.manage');
  const sponsor = scope.require('sponsors', draft.sponsorId);
  if (!sponsor) throw new CommercialError('Sponsor not found');
  if (!draft.startsAt || !draft.endsAt) throw new CommercialError('A campaign needs a flight window');
  if (Date.parse(draft.endsAt) <= Date.parse(draft.startsAt)) {
    throw new CommercialError('The campaign end date must be after the start date');
  }
  const placements = draft.placementIds ?? [];
  for (const id of placements) {
    if (!scope.require('inventoryPlacements', id)) throw new CommercialError('Unknown placement');
  }
  const campaign = scope.insert('campaigns', {
    sponsorId: draft.sponsorId,
    name: draft.name.trim(),
    startsAt: draft.startsAt,
    endsAt: draft.endsAt,
    placementIds: placements,
    impressionCap: draft.impressionCap ? Number(draft.impressionCap) : null,
    frequencyCapPerSession: Number(draft.frequencyCapPerSession ?? 3),
    contractedValueMinor: Number(draft.contractedValueMinor ?? 0),
    currency: draft.currency ?? scope.tenant.currency,
    state: 'scheduled'
  });
  scope.audit('campaign.created', { campaignId: campaign.id, sponsorId: sponsor.id, window: [campaign.startsAt, campaign.endsAt] });
  return campaign;
}

export function uploadCreative(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('sponsor.manage');
  const campaign = scope.require('campaigns', draft.campaignId);
  if (!campaign) throw new CommercialError('Campaign not found');
  if (!draft.alt || draft.alt.trim().length < 4) {
    throw new CommercialError('Creative needs alt text — sponsor units are in scope for WCAG 2.2 AA.');
  }
  const creative = scope.insert('creatives', {
    campaignId: draft.campaignId,
    headline: draft.headline?.trim() ?? '',
    body: draft.body?.trim() ?? '',
    callToAction: draft.callToAction?.trim() ?? 'Find out more',
    clickUrl: safeUrl(draft.clickUrl),
    alt: draft.alt.trim(),
    background: draft.background ?? '#111827',
    foreground: draft.foreground ?? '#ffffff',
    state: 'pending_approval'
  });
  scope.audit('creative.uploaded', { creativeId: creative.id, campaignId: campaign.id });
  return creative;
}

/** Approval is its own permission: uploading is not the same authority as running. */
export function reviewCreative(store, session, tenantId, creativeId, decision, note = '') {
  const scope = store.scoped(session, tenantId);
  scope.assert('creative.approve');
  if (!['approved', 'rejected'].includes(decision)) throw new CommercialError('Decision must be approved or rejected');
  const creative = scope.require('creatives', creativeId);
  if (!creative) throw new CommercialError('Creative not found');
  const updated = scope.update('creatives', creativeId, {
    state: decision,
    reviewedBy: session.email ?? session.role,
    reviewedAt: store.clock.iso(),
    reviewNote: note
  });
  scope.audit(`creative.${decision}`, { creativeId, campaignId: creative.campaignId, note });
  return updated;
}

// -------------------------------------------------------------- ad serving

/**
 * Choose a creative for a placement, or explain why nothing may serve.
 *
 * @param sessionState { seen: { [creativeId]: count } } — per-visit frequency memory
 * @returns { creative, campaign } or { unfilled: reason }
 */
export function selectCreative(scope, placementKey, sessionState = { seen: {} }) {
  const placement = scope.find('inventoryPlacements', (p) => p.key === placementKey && p.active);
  if (!placement) return { unfilled: 'no_placement' };

  const now = scope.clock.now();
  const candidates = [];
  let sawOutOfFlight = false;
  let sawUnapproved = false;
  let sawCapped = false;

  for (const campaign of scope.list('campaigns')) {
    if (!campaign.placementIds.includes(placement.id)) continue;
    if (campaign.state === 'paused') continue;
    if (now < Date.parse(campaign.startsAt) || now > Date.parse(campaign.endsAt)) { sawOutOfFlight = true; continue; }

    const approved = scope.list('creatives', (c) => c.campaignId === campaign.id && c.state === 'approved');
    if (!approved.length) {
      if (scope.list('creatives', (c) => c.campaignId === campaign.id).length) sawUnapproved = true;
      continue;
    }
    if (campaign.impressionCap !== null && deliveredImpressions(scope, campaign.id) >= campaign.impressionCap) {
      sawCapped = true;
      continue;
    }
    for (const creative of approved) {
      if ((sessionState.seen?.[creative.id] ?? 0) >= campaign.frequencyCapPerSession) { sawCapped = true; continue; }
      candidates.push({ creative, campaign, placement });
    }
  }

  if (!candidates.length) {
    const reason = sawCapped ? 'capped' : sawUnapproved ? 'no_approved_creative' : sawOutOfFlight ? 'out_of_flight' : 'no_demand';
    return { unfilled: reason, placement };
  }

  // Rotate by least-delivered so a campaign with a cap does not starve its peers.
  candidates.sort((a, b) => deliveredImpressions(scope, a.campaign.id) - deliveredImpressions(scope, b.campaign.id));
  return candidates[0];
}

/**
 * Record a viewable impression. "Viewable" is defined once, here, so the number
 * on the sponsor report and the number on the dashboard cannot diverge.
 */
export function recordImpression(scope, { campaignId, creativeId, placementId }, sessionState = null) {
  const event = scope.insert('deliveryEvents', {
    kind: 'impression', campaignId, creativeId, placementId, at: scope.clock.iso()
  });
  scope.track('ad_impression', { campaignId, creativeId, placementId });
  if (sessionState) {
    sessionState.seen = sessionState.seen ?? {};
    sessionState.seen[creativeId] = (sessionState.seen[creativeId] ?? 0) + 1;
  }
  return event;
}

export function recordClick(scope, { campaignId, creativeId, placementId }) {
  const event = scope.insert('deliveryEvents', {
    kind: 'click', campaignId, creativeId, placementId, at: scope.clock.iso()
  });
  scope.track('ad_click', { campaignId, creativeId, placementId });
  return event;
}

export function recordUnfilled(scope, placementId, reason) {
  scope.track('ad_request_unfilled', { placementId, reason });
}

export function deliveredImpressions(scope, campaignId) {
  return scope.list('deliveryEvents', (d) => d.campaignId === campaignId && d.kind === 'impression').length;
}

// ---------------------------------------------------------------- reporting

/**
 * The sponsor value report. The "Sponsor value" validation gate is passed by one
 * exportable report with credible impressions, clicks and reach, so reach is
 * counted as distinct following fans rather than as raw impressions.
 */
export function campaignReport(scope, campaignId, { from = null, to = null } = {}) {
  const campaign = scope.require('campaigns', campaignId);
  if (!campaign) throw new CommercialError('Campaign not found');
  const sponsor = scope.require('sponsors', campaign.sponsorId);
  const placements = scope.list('inventoryPlacements');

  const inWindow = (row) => {
    const ts = Date.parse(row.at ?? row.createdAt);
    if (from && ts < Date.parse(from)) return false;
    if (to && ts > Date.parse(to)) return false;
    return true;
  };
  const events = scope.list('deliveryEvents', (d) => d.campaignId === campaignId).filter(inWindow);

  const byPlacement = new Map();
  for (const event of events) {
    const key = event.placementId;
    if (!byPlacement.has(key)) byPlacement.set(key, { impressions: 0, clicks: 0 });
    const bucket = byPlacement.get(key);
    if (event.kind === 'impression') bucket.impressions += 1;
    if (event.kind === 'click') bucket.clicks += 1;
  }

  const impressions = events.filter((e) => e.kind === 'impression').length;
  const clicks = events.filter((e) => e.kind === 'click').length;
  const byDay = groupByDay(events);

  return {
    club: scope.tenant.name,
    sponsor: sponsor?.name ?? 'Unknown sponsor',
    campaign: campaign.name,
    window: { from: from ?? campaign.startsAt, to: to ?? campaign.endsAt },
    contractedValueMinor: campaign.contractedValueMinor,
    currency: campaign.currency,
    impressions,
    clicks,
    ctr: impressions ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
    reach: followingReach(scope),
    capState: campaign.impressionCap ? `${impressions} / ${campaign.impressionCap}` : 'uncapped',
    costPerThousandMinor: impressions ? Math.round((campaign.contractedValueMinor / impressions) * 1000) : null,
    rows: [...byPlacement.entries()].map(([placementId, v]) => ({
      placement: placements.find((p) => p.id === placementId)?.label ?? placementId,
      impressions: v.impressions,
      clicks: v.clicks,
      ctr: v.impressions ? Number(((v.clicks / v.impressions) * 100).toFixed(2)) : 0
    })),
    byDay
  };
}

function groupByDay(events) {
  const days = new Map();
  for (const event of events) {
    const day = String(event.at ?? event.createdAt).slice(0, 10);
    if (!days.has(day)) days.set(day, { day, impressions: 0, clicks: 0 });
    const bucket = days.get(day);
    if (event.kind === 'impression') bucket.impressions += 1;
    if (event.kind === 'click') bucket.clicks += 1;
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

function followingReach(scope) {
  return new Set(scope.list('clubFollows', (f) => f.active).map((f) => f.fanId)).size;
}

/** Books Geronimo's share when a campaign completes. Feeds the economics view. */
export function settleCampaign(store, session, tenantId, campaignId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('sponsor.manage');
  const campaign = scope.require('campaigns', campaignId);
  const sponsor = scope.require('sponsors', campaign.sponsorId);
  if (scope.find('revenueShareLedger', (r) => r.campaignId === campaignId)) {
    throw new CommercialError('This campaign has already been settled');
  }
  const geronimoShareMinor = Math.round((campaign.contractedValueMinor * (sponsor.revenueSharePct ?? 0)) / 100);
  const entry = scope.insert('revenueShareLedger', {
    campaignId,
    sponsorId: sponsor.id,
    grossMinor: campaign.contractedValueMinor,
    geronimoShareMinor,
    clubShareMinor: campaign.contractedValueMinor - geronimoShareMinor,
    currency: campaign.currency
  });
  scope.update('campaigns', campaignId, { state: 'settled' });
  scope.audit('campaign.settled', { campaignId, geronimoShareMinor });
  return entry;
}

export function safeUrl(url) {
  const value = String(url ?? '').trim();
  return /^https?:\/\//i.test(value) ? value : '#';
}

export function toCsv(rows, columns) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => escape(typeof c.get === 'function' ? c.get(row) : row[c.key])).join(','));
  return [header, ...body].join('\n');
}
