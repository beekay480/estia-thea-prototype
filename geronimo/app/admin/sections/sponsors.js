/**
 * Sponsors, campaigns, creative approval and the delivery report.
 *
 * The sponsor-value gate is passed by one exportable report a sponsor can act on.
 * Everything on this screen exists to make that report defensible: approval state,
 * flight window, caps, and the reason any placement went unfilled.
 */

import { html, raw, formatDate, formatNumber, formatMoney } from '../../dom.js';
import { pill, notice, emptyState, statCard } from '../../components.js';
import { pageHeader } from '../shell.js';
import { SPONSOR_CATEGORIES, PROHIBITED_CATEGORIES, campaignReport, deliveredImpressions } from '../../../core/services/commercial.js';
import { commercialDashboard } from '../../../core/services/analytics.js';

export function sponsorsSection(ctx, scope, tenant, { id = null } = {}) {
  if (id) return reportView(ctx, scope, tenant, id);

  const dashboard = commercialDashboard(scope);
  const sponsors = scope.list('sponsors');
  const campaigns = scope.list('campaigns');
  const pending = scope.list('creatives', (c) => c.state === 'pending_approval');
  const placements = scope.list('inventoryPlacements');
  const canApprove = scope.can('creative.approve');

  return html`
    ${pageHeader('Sponsors & inventory',
      'Placements, campaigns and creative approval. A creative that is not approved cannot serve, on any surface.')}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Viewable impressions', formatNumber(dashboard.impressions), `${dashboard.ctrPct}% CTR`)}
      ${statCard('Fill rate', dashboard.fillRatePct === null ? '—' : `${dashboard.fillRatePct}%`,
        `${formatNumber(Object.values(dashboard.unfilledByReason).reduce((a, b) => a + b, 0))} unfilled requests`)}
      ${statCard('Live campaigns', formatNumber(dashboard.liveCampaigns), `${formatNumber(campaigns.length)} in total`)}
      ${statCard('Contracted value', formatMoney(dashboard.contractedValueMinor, 'USD'), 'Across all campaigns')}
    </div>

    ${pending.length ? notice('warn', `${pending.length} creative awaiting approval`,
      'Until a creative is approved its placements serve unfilled — that is why the fill rate drops.') : ''}

    <div class="grid grid--main" style="margin-top:18px">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Campaigns</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Campaign</th><th>Flight</th><th>State</th><th class="num">Impressions</th><th class="num">Cap</th><th></th></tr></thead>
              <tbody>
                ${campaigns.length ? campaigns.map((campaign) => {
                  const sponsor = scope.get('sponsors', campaign.sponsorId);
                  const delivered = deliveredImpressions(scope, campaign.id);
                  const now = scope.clock.now();
                  const inFlight = now >= Date.parse(campaign.startsAt) && now <= Date.parse(campaign.endsAt);
                  return html`
                    <tr>
                      <td><strong>${campaign.name}</strong><div class="tiny muted">${sponsor?.name ?? '—'}</div></td>
                      <td class="small">${formatDate(campaign.startsAt)} → ${formatDate(campaign.endsAt)}</td>
                      <td>${campaign.state === 'settled' ? pill('Settled', 'ghost') : inFlight ? pill('In flight', 'ok') : pill('Out of flight', 'ghost')}</td>
                      <td class="num">${formatNumber(delivered)}</td>
                      <td class="num">${campaign.impressionCap ? formatNumber(campaign.impressionCap) : '—'}</td>
                      <td class="num"><a class="btn btn--sm btn--subtle" href="#/admin/sponsors/${campaign.id}">Report</a></td>
                    </tr>`;
                }) : html`<tr><td colspan="6">${emptyState('No campaigns yet.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Creative approval queue</h2></div>
          <div class="card__body stack">
            ${pending.length ? pending.map((creative) => {
              const campaign = scope.get('campaigns', creative.campaignId);
              return html`
                <div class="card">
                  <div class="card__body stack">
                    <div class="ad" style="background:${creative.background};color:${creative.foreground}">
                      <span class="ad__inner">
                        <span class="ad__text">
                          <span class="ad__headline">${creative.headline}</span>
                          <span class="ad__body">${creative.body}</span>
                        </span>
                        <span class="ad__cta">${creative.callToAction}</span>
                      </span>
                    </div>
                    <div class="row row--between">
                      <div class="small muted">
                        ${campaign?.name ?? '—'} · alt: “${creative.alt}” · <span class="mono tiny">${creative.clickUrl}</span>
                      </div>
                      ${canApprove ? html`
                        <div class="row" style="gap:6px">
                          <button class="btn--subtle btn--sm" data-action="reject-creative" data-id="${creative.id}">Reject</button>
                          <button class="btn--sm" data-action="approve-creative" data-id="${creative.id}">Approve</button>
                        </div>` : pill('Approval needs the commercial role', 'ghost')}
                    </div>
                  </div>
                </div>`;
            }) : emptyState('Nothing awaiting approval.')}
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Why placements went unfilled</h2></div>
          <div class="card__body">
            ${Object.keys(dashboard.unfilledByReason).length ? html`
              <table class="table--compact">
                <tbody>
                  ${Object.entries(dashboard.unfilledByReason).sort((a, b) => b[1] - a[1]).map(([reason, count]) => html`
                    <tr><td>${unfilledLabel(reason)}</td><td class="num">${formatNumber(count)}</td></tr>`)}
                </tbody>
              </table>` : emptyState('Every request was filled.')}
          </div>
        </div>
      </div>

      <div class="stack">
        <form class="card" data-form="create-sponsor">
          <div class="card__head"><h2>Add a sponsor</h2></div>
          <div class="card__body">
            <div class="field"><label for="sp-name">Sponsor name</label><input id="sp-name" name="name" required /></div>
            <div class="field">
              <label for="sp-cat">Category</label>
              <select id="sp-cat" name="category">
                ${SPONSOR_CATEGORIES.map((c) => html`<option value="${c}">${c.replace(/_/g, ' ')}</option>`)}
              </select>
              <span class="field__hint">
                Betting and gambling categories are refused by the platform. Changing that is an explicit
                change to the non-goals, after legal review.
              </span>
            </div>
            <div class="field"><label for="sp-share">Geronimo revenue share (%)</label><input id="sp-share" name="revenueSharePct" type="number" min="0" max="100" value="30" /></div>
            <div class="field"><label for="sp-colour">Brand colour</label><input id="sp-colour" name="colour" type="color" value="#1f2937" style="height:44px;padding:4px" /></div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Add sponsor</button></div>
        </form>

        ${sponsors.length ? html`
          <form class="card" data-form="create-campaign">
            <div class="card__head"><h2>New campaign</h2></div>
            <div class="card__body">
              <div class="field">
                <label for="cm-sponsor">Sponsor</label>
                <select id="cm-sponsor" name="sponsorId" required>${sponsors.map((s) => html`<option value="${s.id}">${s.name}</option>`)}</select>
              </div>
              <div class="field"><label for="cm-name">Campaign name</label><input id="cm-name" name="name" required /></div>
              <div class="grid grid--2">
                <div class="field"><label for="cm-start">Starts</label><input id="cm-start" name="startsAt" type="date" required /></div>
                <div class="field"><label for="cm-end">Ends</label><input id="cm-end" name="endsAt" type="date" required /></div>
              </div>
              <div class="field">
                <label>Placements</label>
                ${placements.map((p) => html`
                  <label class="field--inline" style="margin:4px 0;font-weight:400;font-size:13px">
                    <input type="checkbox" name="placementIds" value="${p.id}" checked />
                    <span>${p.label}</span>
                  </label>`)}
              </div>
              <div class="grid grid--2">
                <div class="field"><label for="cm-cap">Impression cap</label><input id="cm-cap" name="impressionCap" type="number" min="0" placeholder="Leave blank for uncapped" /></div>
                <div class="field"><label for="cm-value">Contracted value (minor units)</label><input id="cm-value" name="contractedValueMinor" type="number" min="0" value="1200000" /></div>
              </div>
            </div>
            <div class="card__foot row row--end"><button type="submit">Create campaign</button></div>
          </form>

          <form class="card" data-form="upload-creative">
            <div class="card__head"><h2>Add creative</h2></div>
            <div class="card__body">
              <div class="field">
                <label for="cr-campaign">Campaign</label>
                <select id="cr-campaign" name="campaignId" required>${campaigns.map((c) => html`<option value="${c.id}">${c.name}</option>`)}</select>
              </div>
              <div class="field"><label for="cr-head">Headline</label><input id="cr-head" name="headline" required /></div>
              <div class="field"><label for="cr-body">Body</label><input id="cr-body" name="body" /></div>
              <div class="field"><label for="cr-cta">Call to action</label><input id="cr-cta" name="callToAction" value="Find out more" /></div>
              <div class="field"><label for="cr-url">Click URL</label><input id="cr-url" name="clickUrl" type="url" placeholder="https://…" /></div>
              <div class="field">
                <label for="cr-alt">Alt text</label>
                <input id="cr-alt" name="alt" required minlength="4" />
                <span class="field__hint">Required — sponsor units are in scope for the WCAG 2.2 AA target.</span>
              </div>
              <div class="grid grid--2">
                <div class="field"><label for="cr-bg">Background</label><input id="cr-bg" name="background" type="color" value="#111827" style="height:44px;padding:4px" /></div>
                <div class="field"><label for="cr-fg">Text</label><input id="cr-fg" name="foreground" type="color" value="#ffffff" style="height:44px;padding:4px" /></div>
              </div>
            </div>
            <div class="card__foot row row--end"><button type="submit">Submit for approval</button></div>
          </form>` : ''}
      </div>
    </div>`;
}

function reportView(ctx, scope, tenant, campaignId) {
  let report;
  try {
    report = campaignReport(scope, campaignId);
  } catch (error) {
    return html`${notice('warn', 'Report unavailable', error.message)}`;
  }
  const canExport = scope.can('report.export');

  return html`
    ${pageHeader('Sponsor delivery report',
      `${report.sponsor} · ${report.campaign} · ${formatDate(report.window.from)} → ${formatDate(report.window.to)}`,
      html`<a class="btn btn--ghost btn--sm" href="#/admin/sponsors">Back to sponsors</a>
           ${canExport ? html`<button data-action="export-report" data-campaign="${campaignId}">Export CSV</button>` : ''}`)}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Viewable impressions', formatNumber(report.impressions), `Cap: ${report.capState}`)}
      ${statCard('Clicks', formatNumber(report.clicks), `${report.ctr}% CTR`)}
      ${statCard('Reach', formatNumber(report.reach), 'Distinct supporters following the club')}
      ${statCard('Effective CPM', report.costPerThousandMinor === null ? '—' : formatMoney(report.costPerThousandMinor, report.currency),
        `Against ${formatMoney(report.contractedValueMinor, report.currency)} contracted`)}
    </div>

    <div class="grid grid--2">
      <div class="card">
        <div class="card__head"><h2>By placement</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Placement</th><th class="num">Impressions</th><th class="num">Clicks</th><th class="num">CTR</th></tr></thead>
            <tbody>
              ${report.rows.length ? report.rows.map((row) => html`
                <tr><td>${row.placement}</td><td class="num">${formatNumber(row.impressions)}</td>
                  <td class="num">${formatNumber(row.clicks)}</td><td class="num">${row.ctr}%</td></tr>`)
                : html`<tr><td colspan="4">${emptyState('No delivery recorded in this window.')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h2>By day</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Day</th><th class="num">Impressions</th><th class="num">Clicks</th></tr></thead>
            <tbody>
              ${report.byDay.length ? report.byDay.map((row) => html`
                <tr><td>${formatDate(row.day)}</td><td class="num">${formatNumber(row.impressions)}</td>
                  <td class="num">${formatNumber(row.clicks)}</td></tr>`)
                : html`<tr><td colspan="3">${emptyState('No delivery recorded.')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card__body">
        <p class="small muted" style="margin:0">
          <strong>What these numbers mean.</strong> An impression is counted once a creative was at least
          50% visible for at least one second — the same rule on every surface. Reach is distinct supporters
          who follow the club, not impression volume. Both trace to single events in the platform's event
          dictionary, which is why this report reconciles to the analytics dashboard exactly.
        </p>
      </div>
    </div>`;
}

function unfilledLabel(reason) {
  return {
    capped: 'Campaign or frequency cap reached',
    no_approved_creative: 'Creative awaiting approval',
    out_of_flight: 'No campaign in flight',
    no_demand: 'No campaign booked on the placement',
    no_placement: 'Placement not configured'
  }[reason] ?? reason;
}
