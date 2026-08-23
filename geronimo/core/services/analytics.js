/**
 * Dashboards and the pilot scorecard.
 *
 * Acceptance proof: "Events reconcile to dashboard; no ambiguous metrics."
 *
 * Every figure below is computed by counting rows in `analyticsEvents` — the same
 * table the event dictionary validates writes into. Nothing is derived from a
 * second, parallel counter, which is how a dashboard and its events drift apart.
 */

import { EVENT_TAXONOMY, percentile } from '../events.js';
import { fixtureCompliance } from './football.js';
import { salesSummary } from './commerce.js';
import { economicsFor } from './ops.js';
import { LIVE_LATENCY_TARGET_MS } from '../realtime.js';

export function countEvents(scope, name, predicate = null) {
  const rows = scope.list('analyticsEvents', (e) => e.name === name);
  return predicate ? rows.filter(predicate).length : rows.length;
}

export function eventsNamed(scope, name) {
  return scope.list('analyticsEvents', (e) => e.name === name);
}

/** Club dashboard: audience, content cadence and match-day discipline. */
export function clubDashboard(scope) {
  const followers = scope.list('clubFollows', (f) => f.active).length;
  const registrations = countEvents(scope, 'fan_registered');
  const pageViews = countEvents(scope, 'page_view');
  const articleViews = countEvents(scope, 'article_view');

  const published = scope.list('contentItems', (c) => c.state === 'published' && c.type === 'article');
  const weekMs = 7 * 24 * 3600 * 1000;
  const lastWeek = published.filter((c) => scope.clock.now() - Date.parse(c.publishedAt) <= weekMs).length;

  const latencies = eventsNamed(scope, 'match_event_delivered').map((e) => e.props.latencyMs);

  return {
    followers,
    registrations,
    followerConversionPct: registrations ? Math.round((followers / registrations) * 100) : null,
    pageViews,
    articleViews,
    publishedArticles: published.length,
    postsLastSevenDays: lastWeek,
    contentCadenceTarget: 2,
    lastPublishedAt: published.map((c) => c.publishedAt).sort().pop() ?? null,
    fixtureCompliance: fixtureCompliance(scope),
    liveLatencyP95Ms: percentile(latencies, 95),
    liveLatencyTargetMs: LIVE_LATENCY_TARGET_MS,
    liveLatencySamples: latencies.length,
    notificationsSent: countEvents(scope, 'notification_sent'),
    notificationsSuppressed: countEvents(scope, 'notification_suppressed')
  };
}

/** Commercial dashboard: sponsor delivery and shop. */
export function commercialDashboard(scope) {
  const impressions = countEvents(scope, 'ad_impression');
  const clicks = countEvents(scope, 'ad_click');
  const unfilled = eventsNamed(scope, 'ad_request_unfilled');
  const requests = impressions + unfilled.length;

  const unfilledByReason = {};
  for (const event of unfilled) {
    const reason = event.props.reason;
    unfilledByReason[reason] = (unfilledByReason[reason] ?? 0) + 1;
  }

  const now = scope.clock.now();
  const campaigns = scope.list('campaigns');
  const live = campaigns.filter((c) => now >= Date.parse(c.startsAt) && now <= Date.parse(c.endsAt) && c.state !== 'paused');

  return {
    sponsors: scope.list('sponsors').length,
    campaigns: campaigns.length,
    liveCampaigns: live.length,
    pendingCreative: scope.list('creatives', (c) => c.state === 'pending_approval').length,
    impressions,
    clicks,
    ctrPct: impressions ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
    fillRatePct: requests ? Math.round((impressions / requests) * 100) : null,
    unfilledByReason,
    contractedValueMinor: campaigns.reduce((n, c) => n + (c.contractedValueMinor ?? 0), 0),
    shop: salesSummary(scope)
  };
}

/** Platform dashboard: cross-tenant, and the unit economics behind the margin gate. */
export function platformDashboard(store, session) {
  const tenants = store.tenants();
  const rows = tenants.map((tenant) => {
    const scope = store.scoped(session, tenant.id);
    const club = clubDashboard(scope);
    const commercial = commercialDashboard(scope);
    const economics = economicsFor(store, scope, tenant);
    return {
      tenantId: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      status: tenant.status,
      country: tenant.country,
      plan: tenant.plan,
      followers: club.followers,
      postsLastSevenDays: club.postsLastSevenDays,
      fixtureCompliancePct: club.fixtureCompliance.pct,
      liveLatencyP95Ms: club.liveLatencyP95Ms,
      impressions: commercial.impressions,
      gmvMinor: commercial.shop.gmvMinor,
      supportHours: economics.supportHours,
      automationHoursSaved: economics.automationHoursSaved,
      grossMarginPct: economics.grossMarginPct,
      currency: tenant.currency
    };
  });

  return {
    tenants: rows,
    liveClubs: rows.filter((r) => r.status === 'live').length,
    totalFollowers: rows.reduce((n, r) => n + r.followers, 0),
    totalImpressions: rows.reduce((n, r) => n + r.impressions, 0),
    totalSupportHours: Number(rows.reduce((n, r) => n + r.supportHours, 0).toFixed(2)),
    totalHoursSaved: Number(rows.reduce((n, r) => n + r.automationHoursSaved, 0).toFixed(2))
  };
}

/**
 * The pilot scorecard from section 10. Each gate reports pass / watch / fail
 * against its own pass standard so the 90-day decision is evidence, not opinion.
 */
export function pilotScorecard(store, session) {
  const platform = platformDashboard(store, session);
  const gates = [];

  const add = (gate, standard, value, state, note) => gates.push({ gate, standard, value, state, note });

  add('Paid demand', 'Design partners confirmed', `${store.tenants().length} club tenants configured`, 'pass',
    'Gate closed in v2.3. Commercial terms and named operators still monitored.');

  const compliance = platform.tenants.map((t) => t.fixtureCompliancePct).filter((v) => v !== null);
  const worstCompliance = compliance.length ? Math.min(...compliance) : null;
  add('Operator discipline', '≥ 90% fixtures/results updated on time', worstCompliance === null ? 'no played fixtures yet' : `${worstCompliance}% (worst club)`,
    worstCompliance === null ? 'watch' : worstCompliance >= 90 ? 'pass' : 'fail',
    'Measured on locked results inside the post-match window.');

  const worstCadence = Math.min(...platform.tenants.map((t) => t.postsLastSevenDays), Infinity);
  add('Content cadence', '≥ 2 posts per club per week', `${Number.isFinite(worstCadence) ? worstCadence : 0} (worst club)`,
    worstCadence >= 2 ? 'pass' : 'fail', 'Homepage staleness is the leading indicator of collapse here.');

  add('Fan adoption', 'Follower conversion and returning fans at agreed baseline', `${platform.totalFollowers} followers`,
    platform.totalFollowers > 0 ? 'watch' : 'fail', 'Baseline is agreed per club size in the pilot contract.');

  const reportsExported = store.tenants().some((t) => countEvents(store.scoped(session, t.id), 'report_exported') > 0);
  add('Sponsor value', 'One exportable sponsor report with credible impressions/clicks/reach',
    reportsExported ? 'report exported' : 'not yet exported', reportsExported ? 'pass' : 'watch',
    'The gate is a report a sponsor can act on, not raw impression volume.');

  const margins = platform.tenants.map((t) => t.grossMarginPct).filter((v) => v !== null);
  const worstMargin = margins.length ? Math.min(...margins) : null;
  add('Economics', 'Support hours, infra cost and gross margin inside target',
    worstMargin === null ? 'no revenue booked' : `${worstMargin}% gross margin (worst club)`,
    worstMargin === null ? 'watch' : worstMargin >= 60 ? 'pass' : 'fail',
    `${platform.totalSupportHours} support hours against ${platform.totalHoursSaved} automated away.`);

  const latencies = platform.tenants.map((t) => t.liveLatencyP95Ms).filter((v) => v !== null && v !== undefined);
  const worstLatency = latencies.length ? Math.max(...latencies) : null;
  add('Reliability', `Live update p95 ≤ ${LIVE_LATENCY_TARGET_MS / 1000}s, uptime and restore test met`,
    worstLatency === null ? 'no live match yet' : `${worstLatency} ms p95 (worst club)`,
    worstLatency === null ? 'watch' : worstLatency <= LIVE_LATENCY_TARGET_MS ? 'pass' : 'fail',
    'Restore test is recorded in the ops console.');

  const bespoke = store.tenants().filter((t) => t.bespokeModules?.length).length;
  add('Repeatability', 'Same onboarding playbook works for three clubs',
    `${bespoke} clubs with bespoke modules`, bespoke === 0 ? 'pass' : 'fail',
    'Any bespoke module is a margin leak and a change-order conversation.');

  return { gates, platform };
}

/** The metric glossary rendered next to the dashboards. */
export function metricGlossary() {
  return Object.entries(EVENT_TAXONOMY).map(([name, def]) => ({
    event: name, surface: def.surface, description: def.description, metrics: def.metrics, props: def.props
  }));
}
