/**
 * Club overview.
 *
 * The first screen a club operator sees is the one the validation gates are
 * measured on: content cadence, fixture compliance, follower growth, sponsor
 * delivery and support burden. If those are healthy, the club is operating the
 * system; if they are not, the pilot has a problem worth naming early.
 */

import { html, formatDate, formatNumber, relativeTime } from '../../dom.js';
import { statCard, pill, bar, emptyState, notice } from '../../components.js';
import { pageHeader } from '../shell.js';
import { clubDashboard, commercialDashboard } from '../../../core/services/analytics.js';
import { economicsFor, ONBOARDING_TEMPLATE } from '../../../core/services/ops.js';
import { launchBlockers } from '../../../core/services/tenancy.js';
import { upcomingFixtures, liveFixture } from '../../../core/services/football.js';
import { LIVE_LATENCY_TARGET_MS } from '../../../core/realtime.js';

export function overviewSection(ctx, scope, tenant) {
  const club = clubDashboard(scope);
  const commercial = commercialDashboard(scope);
  const economics = economicsFor(ctx.platform.store, scope, tenant);
  const live = liveFixture(scope);
  const next = upcomingFixtures(scope, 1)[0];
  const blockers = tenant.status === 'live' ? [] : launchBlockers(ctx.platform.store, scope, tenant);
  const tasks = scope.list('onboardingTasks');
  const done = tasks.filter((t) => t.state === 'done').length;

  return html`
    ${pageHeader(tenant.name,
      `${tenant.status === 'live' ? 'Live' : 'In onboarding'} · ${tenant.country} · ${tenant.domain ?? tenant.subdomain} · ${tenant.plan.replace('_', ' ')}`,
      html`<a class="btn btn--ghost btn--sm" href="#/c/${tenant.slug}" target="_blank" rel="noopener">Open the public site</a>`)}

    ${tenant.status !== 'live' ? html`
      <div class="notice notice--warn" style="margin-bottom:18px">
        <div>
          <strong>This club is not published yet.</strong>
          ${blockers.length ? html`<ul class="small">${blockers.map((b) => html`<li>${b}</li>`)}</ul>`
            : html`<div class="small">Nothing is blocking launch. Publish from Site settings.</div>`}
        </div>
      </div>` : ''}

    ${live ? html`
      <div class="notice notice--bad" style="margin-bottom:18px">
        <div><strong>A match is live now.</strong>
        <div class="small">Open Match day to record events, or the public match centre to see what supporters see.</div></div>
      </div>` : ''}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Followers', formatNumber(club.followers),
        club.followerConversionPct === null ? 'No registrations yet' : `${club.followerConversionPct}% of registrations`)}
      ${statCard('Posts this week', formatNumber(club.postsLastSevenDays),
        `Last published ${club.lastPublishedAt ? relativeTime(club.lastPublishedAt, scope.clock.now()) : 'never'}`,
        { meter: {
            value: club.postsLastSevenDays, target: club.contentCadenceTarget,
            ceiling: Math.max(club.contentCadenceTarget * 2, club.postsLastSevenDays),
            caption: `Cadence gate — target ${club.contentCadenceTarget} a week`
          } })}
      ${statCard('Fixture compliance', club.fixtureCompliance.pct === null ? '—' : `${club.fixtureCompliance.pct}%`,
        `${club.fixtureCompliance.onTime}/${club.fixtureCompliance.played} locked on time`,
        club.fixtureCompliance.pct === null ? {} : { meter: {
            value: club.fixtureCompliance.pct, target: club.fixtureCompliance.target, ceiling: 100,
            caption: `Operator gate — target ${club.fixtureCompliance.target}%`
          } })}
      ${statCard('Live update p95', club.liveLatencyP95Ms === null ? '—' : `${formatNumber(club.liveLatencyP95Ms)} ms`,
        `${formatNumber(club.liveLatencySamples)} delivered events`,
        club.liveLatencyP95Ms === null ? {} : { meter: {
            value: club.liveLatencyP95Ms, target: LIVE_LATENCY_TARGET_MS, lowerIsBetter: true,
            ceiling: LIVE_LATENCY_TARGET_MS * 1.4,
            caption: `Reliability gate — target ${LIVE_LATENCY_TARGET_MS / 1000}s`
          } })}
      ${statCard('Sponsor impressions', formatNumber(commercial.impressions),
        `${commercial.ctrPct}% CTR · fill ${commercial.fillRatePct ?? '—'}%`)}
      ${statCard('Support hours', formatNumber(economics.supportHours),
        `${formatNumber(economics.automationHoursSaved)} automated away`)}
    </div>

    <div class="grid grid--main">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Next up</h2></div>
          <div class="card__body stack">
            ${next ? html`
              <div class="row row--between">
                <div>
                  <strong>${scope.get('opponents', next.opponentId)?.name ?? 'Opponent'}</strong>
                  <div class="small muted">${formatDate(next.kickOff, { withTime: true, timezone: tenant.timezone })} · ${next.homeAway === 'home' ? 'Home' : 'Away'}</div>
                </div>
                ${next.state === 'squads_confirmed' ? pill('Squads confirmed', 'ok') : pill('Squads not confirmed', 'warn')}
              </div>
              <a class="btn btn--block" href="#/admin/matchday">Open the match operator console</a>` : emptyState('No upcoming fixture in the calendar.')}
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Needs attention</h2></div>
          <div class="card__body">
            ${attentionList(ctx, scope, tenant, club, commercial)}
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Onboarding</h2><span class="spacer"></span>
            <span class="small muted">${done}/${tasks.length}</span></div>
          <div class="card__body stack">
            ${bar((done / Math.max(1, tasks.length)) * 100, done === tasks.length ? 'ok' : '')}
            <ul class="checklist">
              ${tasks.map((task) => html`
                <li class="${task.state === 'done' ? 'is-done' : ''}">
                  <span class="checklist__mark">${task.state === 'done' ? '✓' : '○'}</span>
                  <span>${task.label}<br><span class="tiny muted">${task.owner}</span></span>
                </li>`)}
            </ul>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Unit economics</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <tbody>
                <tr><td>Plan</td><td class="num">${economics.plan?.label ?? tenant.plan}</td></tr>
                <tr><td>Annual licence</td><td class="num">${money(economics.annualFeeMinor)}</td></tr>
                <tr><td>Shop fees booked</td><td class="num">${money(economics.shopFeesMinor)}</td></tr>
                <tr><td>Sponsor share</td><td class="num">${money(economics.sponsorShareMinor)}</td></tr>
                <tr><td>Monthly revenue</td><td class="num">${money(economics.monthlyRevenueMinor)}</td></tr>
                <tr><td>Monthly cost</td><td class="num">${money(economics.monthlyCostMinor)}</td></tr>
                <tr><th>Gross margin</th><th class="num">${economics.grossMarginPct === null ? '—' : `${economics.grossMarginPct}%`}</th></tr>
              </tbody>
            </table>
            <p class="tiny muted" style="margin:10px 0 0">
              Cost model: infrastructure per club plus booked support hours at the platform rate.
              Margin below target is the stop-loss signal in section 10.
            </p>
          </div>
        </div>
      </div>
    </div>`;
}

function attentionList(ctx, scope, tenant, club, commercial) {
  const items = [];

  if (club.postsLastSevenDays < club.contentCadenceTarget) {
    items.push(['warn', `Only ${club.postsLastSevenDays} post${club.postsLastSevenDays === 1 ? '' : 's'} in the last seven days`,
      `The content-cadence gate is ${club.contentCadenceTarget} per week. A stale homepage is the leading indicator of fan drop-off.`]);
  }
  if (club.fixtureCompliance.pct !== null && club.fixtureCompliance.pct < club.fixtureCompliance.target) {
    items.push(['bad', `Fixture compliance is ${club.fixtureCompliance.pct}%`,
      `${club.fixtureCompliance.played - club.fixtureCompliance.onTime} result(s) were not locked inside the window. The operator-discipline gate needs ${club.fixtureCompliance.target}%.`]);
  }
  if (commercial.pendingCreative) {
    items.push(['warn', `${commercial.pendingCreative} sponsor creative awaiting approval`,
      'Unapproved creative cannot serve, so those placements are running unfilled.']);
  }
  if (commercial.shop.unfulfilled) {
    items.push(['warn', `${commercial.shop.unfulfilled} paid order${commercial.shop.unfulfilled === 1 ? '' : 's'} not yet fulfilled`,
      'The club or its partner is the fulfiller; Geronimo only tracks the state.']);
  }
  const openRequests = scope.list('dataRequests', (r) => r.state === 'received');
  if (openRequests.length) {
    items.push(['bad', `${openRequests.length} supporter data request${openRequests.length === 1 ? '' : 's'} open`,
      'Export and deletion requests are time-bound. Action them from Supporters.']);
  }
  const scheduled = scope.list('contentItems', (c) => c.state === 'scheduled');
  if (scheduled.length) {
    items.push(['info', `${scheduled.length} item${scheduled.length === 1 ? '' : 's'} scheduled`,
      `Next: ${formatDate(scheduled.map((s) => s.scheduledFor).sort()[0], { withTime: true, timezone: tenant.timezone })}`]);
  }

  if (!items.length) return emptyState('Nothing needs attention. Every gate is inside target for this club.');
  // Most serious first: an operator reads down, and the ordering is the triage.
  const rank = { bad: 0, warn: 1, info: 2, ok: 3 };
  items.sort((a, b) => rank[a[0]] - rank[b[0]]);
  return html`<div class="stack">${items.map(([kind, title, body]) => notice(kind, title, body, { severity: true }))}</div>`;
}

function money(minor) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format((minor ?? 0) / 100);
}
