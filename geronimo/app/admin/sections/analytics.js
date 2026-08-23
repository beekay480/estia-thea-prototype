/**
 * Dashboards, the metric glossary and the pilot scorecard.
 *
 * The glossary is not documentation bolted on afterwards — it is generated from
 * the same dictionary that validates every write, so a metric cannot exist on a
 * dashboard without an event behind it.
 */

import { html, formatNumber, formatMoney, formatDate } from '../../dom.js';
import { pill, statCard, emptyState, bar, notice } from '../../components.js';
import { pageHeader } from '../shell.js';
import { clubDashboard, commercialDashboard, platformDashboard, pilotScorecard, metricGlossary, countEvents } from '../../../core/services/analytics.js';
import { EVENT_TAXONOMY, allMetrics } from '../../../core/events.js';
import { LIVE_LATENCY_TARGET_MS } from '../../../core/realtime.js';

export function analyticsSection(ctx, scope, tenant, { query = {} } = {}) {
  const tab = query.tab ?? 'club';
  const canExport = scope.can('report.export');

  return html`
    ${pageHeader('Analytics',
      'Every figure below traces to one event in the shared dictionary. Nothing is counted twice and nothing is estimated.',
      canExport ? html`<button data-action="export-events">Export events CSV</button>` : null)}

    <div class="tabs" role="tablist">
      ${[['club', 'Club'], ['commercial', 'Commercial'], ['glossary', 'Metric glossary']].map(([key, label]) => html`
        <button role="tab" aria-selected="${tab === key}" data-action="analytics-tab" data-tab="${key}">${label}</button>`)}
    </div>

    ${tab === 'club' ? clubTab(scope, tenant) : ''}
    ${tab === 'commercial' ? commercialTab(scope, tenant) : ''}
    ${tab === 'glossary' ? glossaryTab(scope) : ''}`;
}

function clubTab(scope, tenant) {
  const club = clubDashboard(scope);
  const latencyOk = club.liveLatencyP95Ms === null || club.liveLatencyP95Ms <= LIVE_LATENCY_TARGET_MS;

  return html`
    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Page views', formatNumber(club.pageViews), `${formatNumber(club.articleViews)} article views`)}
      ${statCard('Registrations', formatNumber(club.registrations), 'Verified by one-time code')}
      ${statCard('Followers', formatNumber(club.followers), club.followerConversionPct === null ? '—' : `${club.followerConversionPct}% conversion`)}
      ${statCard('Notifications sent', formatNumber(club.notificationsSent), `${formatNumber(club.notificationsSuppressed)} withheld`)}
    </div>

    <div class="grid grid--2">
      <div class="card">
        <div class="card__head"><h2>Content cadence</h2></div>
        <div class="card__body stack">
          ${bar((club.postsLastSevenDays / club.contentCadenceTarget) * 100, club.postsLastSevenDays >= club.contentCadenceTarget ? 'ok' : 'warn')}
          <p class="small" style="margin:0">
            ${club.postsLastSevenDays} post${club.postsLastSevenDays === 1 ? '' : 's'} in the last seven days
            against a gate of ${club.contentCadenceTarget}.
            Last published ${club.lastPublishedAt ? formatDate(club.lastPublishedAt) : 'never'}.
          </p>
          <p class="tiny muted" style="margin:0">Source event: <span class="mono">content.published</span> transitions on article items.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h2>Match-day reliability</h2></div>
        <div class="card__body stack">
          <div class="row row--between">
            <span class="small">Live update p95</span>
            <strong>${club.liveLatencyP95Ms === null ? 'No samples yet' : `${formatNumber(club.liveLatencyP95Ms)} ms`}</strong>
          </div>
          ${club.liveLatencyP95Ms !== null
            ? bar((club.liveLatencyP95Ms / LIVE_LATENCY_TARGET_MS) * 100, latencyOk ? 'ok' : 'bad') : ''}
          <p class="small muted" style="margin:0">
            Target ${LIVE_LATENCY_TARGET_MS / 1000}s, measured operator-to-supporter across
            ${formatNumber(club.liveLatencySamples)} delivered events.
          </p>
          <div class="row row--between">
            <span class="small">Fixture compliance</span>
            <strong>${club.fixtureCompliance.pct === null ? '—' : `${club.fixtureCompliance.pct}%`}</strong>
          </div>
          ${club.fixtureCompliance.pct !== null
            ? bar(club.fixtureCompliance.pct, club.fixtureCompliance.pct >= club.fixtureCompliance.target ? 'ok' : 'bad') : ''}
          <p class="tiny muted" style="margin:0">
            Source event: <span class="mono">result_locked</span> with <span class="mono">onTime</span>.
          </p>
        </div>
      </div>
    </div>`;
}

function commercialTab(scope, tenant) {
  const commercial = commercialDashboard(scope);
  return html`
    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Viewable impressions', formatNumber(commercial.impressions), `${commercial.ctrPct}% CTR`)}
      ${statCard('Fill rate', commercial.fillRatePct === null ? '—' : `${commercial.fillRatePct}%`, 'Filled ÷ total requests')}
      ${statCard('GMV', formatMoney(commercial.shop.gmvMinor, tenant.currency), `${formatNumber(commercial.shop.orders)} orders`)}
      ${statCard('Platform fee', formatMoney(commercial.shop.feeMinor, tenant.currency), 'Booked to the fee ledger')}
    </div>
    <div class="grid grid--2">
      <div class="card">
        <div class="card__head"><h2>Shop funnel</h2></div>
        <div class="card__body">
          <table class="table--compact">
            <tbody>
              <tr><td>Product views</td><td class="num">${formatNumber(countEvents(scope, 'product_view'))}</td></tr>
              <tr><td>Added to cart</td><td class="num">${formatNumber(countEvents(scope, 'cart_item_added'))}</td></tr>
              <tr><td>Checkouts started</td><td class="num">${formatNumber(countEvents(scope, 'checkout_started'))}</td></tr>
              <tr><td>Orders paid</td><td class="num">${formatNumber(countEvents(scope, 'order_paid'))}</td></tr>
              <tr><th>Conversion</th><th class="num">${commercial.shop.conversionPct === null ? '—' : `${commercial.shop.conversionPct}%`}</th></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <div class="card__head"><h2>Unfilled requests</h2></div>
        <div class="card__body">
          ${Object.keys(commercial.unfilledByReason).length ? html`
            <table class="table--compact"><tbody>
              ${Object.entries(commercial.unfilledByReason).map(([reason, count]) => html`
                <tr><td>${reason.replace(/_/g, ' ')}</td><td class="num">${formatNumber(count)}</td></tr>`)}
            </tbody></table>` : emptyState('Every request was filled.')}
        </div>
      </div>
    </div>`;
}

function glossaryTab(scope) {
  const glossary = metricGlossary();
  const counts = Object.fromEntries(glossary.map((g) => [g.event, countEvents(scope, g.event)]));
  return html`
    ${notice('info', 'This glossary is generated from the event dictionary.',
      'An event that is not declared here cannot be written, and a property that is not declared is rejected. That is what stops dashboards and reports drifting apart.')}
    <div class="card" style="margin-top:16px">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Event</th><th>Surface</th><th>Feeds</th><th>Properties</th><th class="num">Recorded</th></tr></thead>
          <tbody>
            ${glossary.map((row) => html`
              <tr>
                <td><span class="mono">${row.event}</span><div class="tiny muted">${row.description}</div></td>
                <td>${pill(row.surface, 'ghost')}</td>
                <td class="tiny">${row.metrics.join(', ')}</td>
                <td class="tiny mono muted">${row.props.join(', ')}</td>
                <td class="num">${formatNumber(counts[row.event])}</td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      <div class="card__foot tiny muted">
        ${glossary.length} declared events feeding ${allMetrics().length} named metrics.
      </div>
    </div>`;
}

// ---------------------------------------------------------------- network

export function networkSection(ctx) {
  const store = ctx.platform.store;
  const session = ctx.adminSession;
  const scorecard = pilotScorecard(store, session);
  const platform = scorecard.platform;

  return html`
    ${pageHeader('Network', 'Cross-tenant view and the pilot scorecard from section 10 of the build specification. Only a platform role can see this.')}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Live clubs', formatNumber(platform.liveClubs), `${formatNumber(platform.tenants.length)} tenants`)}
      ${statCard('Followers', formatNumber(platform.totalFollowers), 'Across the network')}
      ${statCard('Impressions', formatNumber(platform.totalImpressions), 'Viewable')}
      ${statCard('Support hours', formatNumber(platform.totalSupportHours), `${formatNumber(platform.totalHoursSaved)} automated away`)}
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="card__head"><h2>Pilot scorecard</h2></div>
      <div class="card__body">
        ${scorecard.gates.map((gate) => html`
          <div class="gate-row">
            <div class="gate-row__head">
              <strong>${gate.gate}</strong>
              ${pill(gate.state, gate.state === 'pass' ? 'ok' : gate.state === 'watch' ? 'warn' : 'bad')}
              <span class="spacer"></span>
              <span class="small mono">${gate.value}</span>
            </div>
            <div class="small muted">Pass standard: ${gate.standard}</div>
            <div class="tiny muted">${gate.note}</div>
          </div>`)}
      </div>
      <div class="card__foot tiny muted">
        A gate at "fail" is a stop-loss signal, not a bug: it is the evidence the 90-day build / iterate / stop
        decision is meant to rest on.
      </div>
    </div>

    <div class="card">
      <div class="card__head"><h2>Clubs</h2></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Club</th><th>Status</th><th class="num">Followers</th><th class="num">Posts/wk</th>
              <th class="num">Compliance</th><th class="num">Live p95</th><th class="num">GMV</th>
              <th class="num">Support hrs</th><th class="num">Margin</th></tr>
          </thead>
          <tbody>
            ${platform.tenants.map((row) => html`
              <tr>
                <td><strong>${row.name}</strong><div class="tiny muted">${row.country} · ${row.plan.replace('_', ' ')}</div></td>
                <td>${row.status === 'live' ? pill('Live', 'ok') : pill('Draft', 'warn')}</td>
                <td class="num">${formatNumber(row.followers)}</td>
                <td class="num">${row.postsLastSevenDays}</td>
                <td class="num">${row.fixtureCompliancePct === null ? '—' : `${row.fixtureCompliancePct}%`}</td>
                <td class="num">${row.liveLatencyP95Ms === null ? '—' : `${formatNumber(row.liveLatencyP95Ms)} ms`}</td>
                <td class="num">${formatMoney(row.gmvMinor, row.currency)}</td>
                <td class="num">${row.supportHours}</td>
                <td class="num">${row.grossMarginPct === null ? '—' : `${row.grossMarginPct}%`}</td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      <div class="card__foot tiny muted">
        This is the only screen in the product that reads across tenants, and it requires
        <span class="mono">platform.view</span> on a platform-scoped role. Every club-facing screen is
        filtered to one tenant by the store, not by the query.
      </div>
    </div>`;
}
