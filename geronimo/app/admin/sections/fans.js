/**
 * Supporters: consent state, suppression, notifications and data requests.
 *
 * The club is the controller of this data. The console is deliberately built
 * around evidence — what was consented, what was withheld and why — rather than
 * around a contact list to be exported.
 */

import { html, raw, formatDate, formatNumber } from '../../dom.js';
import { pill, notice, emptyState, statCard } from '../../components.js';
import { pageHeader } from '../shell.js';
import { CONSENT_PURPOSES, CHANNELS, consentState, preferencesFor, isSuppressed, followerCount } from '../../../core/services/audience.js';
import { countEvents } from '../../../core/services/analytics.js';

export function fansSection(ctx, scope, tenant) {
  const store = ctx.platform.store;
  const follows = scope.list('clubFollows');
  const active = follows.filter((f) => f.active);
  const identities = new Map(store.global('fanIdentities').map((f) => [f.id, f]));
  const requests = scope.list('dataRequests').sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
  const open = requests.filter((r) => r.state === 'received');
  const canAction = scope.can('fan.datarequest');

  const consentTotals = {};
  for (const purpose of Object.keys(CONSENT_PURPOSES)) consentTotals[purpose] = 0;
  for (const follow of active) {
    const state = consentState(scope, follow.fanId);
    for (const purpose of Object.keys(CONSENT_PURPOSES)) if (state[purpose]) consentTotals[purpose] += 1;
  }

  const suppressed = scope.list('suppressions');
  const sent = countEvents(scope, 'notification_sent');
  const withheld = scope.list('analyticsEvents', (e) => e.name === 'notification_suppressed');
  const withheldByReason = {};
  for (const event of withheld) {
    withheldByReason[event.props.reason] = (withheldByReason[event.props.reason] ?? 0) + 1;
  }

  return html`
    ${pageHeader('Supporters',
      `${tenant.name} is the controller of this data; Geronimo processes it under contract. Nothing here can be exported to another club.`)}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Following', formatNumber(active.length), `${formatNumber(follows.length - active.length)} unfollowed`)}
      ${statCard('Suppressed', formatNumber(suppressed.length), 'Receive nothing, whatever else is set')}
      ${statCard('Messages sent', formatNumber(sent), `${formatNumber(withheld.length)} withheld`)}
      ${statCard('Open data requests', formatNumber(open.length), `${formatNumber(requests.length)} in total`)}
    </div>

    ${open.length ? notice('warn', `${open.length} data request${open.length === 1 ? '' : 's'} awaiting action`,
      'Export and deletion requests are time-bound obligations. Action them below.') : ''}

    <div class="grid grid--main" style="margin-top:18px">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Supporters</h2><span class="spacer"></span>
            <span class="small muted">${formatNumber(active.length)} following</span></div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Supporter</th><th>Following</th>
                  ${Object.values(CONSENT_PURPOSES).map((p) => html`<th>${p.label}</th>`)}
                  <th>Channels</th><th></th></tr>
              </thead>
              <tbody>
                ${follows.slice(0, 40).map((follow) => {
                  const identity = identities.get(follow.fanId);
                  const state = consentState(scope, follow.fanId);
                  const channels = preferencesFor(scope, follow.fanId).channels;
                  const stopped = isSuppressed(scope, follow.fanId);
                  return html`
                    <tr>
                      <td>
                        <span class="mono tiny">${identity?.email ?? `erased (${follow.fanId})`}</span>
                        <div class="row" style="gap:4px;margin-top:3px">
                          ${identity?.minor ? pill('under 16', 'warn') : ''}
                          ${stopped ? pill('suppressed', 'bad') : ''}
                        </div>
                      </td>
                      <td>${follow.active ? '✓' : '—'}</td>
                      ${Object.keys(CONSENT_PURPOSES).map((key) => html`<td>${state[key] ? '✓' : '—'}</td>`)}
                      <td class="tiny">${Object.keys(CHANNELS).filter((c) => channels[c]).join(', ') || '—'}</td>
                      <td class="num">
                        ${canAction && !stopped
                          ? html`<button class="btn--subtle btn--sm" data-action="suppress-fan" data-fan="${follow.fanId}">Stop messages</button>` : ''}
                      </td>
                    </tr>`;
                })}
              </tbody>
            </table>
          </div>
          ${follows.length > 40 ? html`<div class="card__foot tiny muted">Showing the first 40 of ${formatNumber(follows.length)}.</div>` : ''}
        </div>

        <div class="card">
          <div class="card__head"><h2>Data requests</h2></div>
          <div class="card__body">
            ${requests.length ? html`
              <table class="table--compact">
                <thead><tr><th>Type</th><th>Supporter</th><th>Received</th><th>State</th><th></th></tr></thead>
                <tbody>
                  ${requests.map((r) => html`
                    <tr>
                      <td>${r.kind}</td>
                      <td class="mono tiny">${identities.get(r.fanId)?.email ?? r.fanId}</td>
                      <td class="small">${formatDate(r.receivedAt, { withTime: true })}</td>
                      <td>${r.state === 'completed' ? pill('Completed', 'ok') : pill('Received', 'warn')}</td>
                      <td class="num">
                        ${canAction && r.state === 'received'
                          ? (r.kind === 'export'
                            ? html`<button class="btn--sm" data-action="fulfil-export" data-request="${r.id}" data-fan="${r.fanId}">Generate export</button>`
                            : html`<button class="btn--sm btn--danger" data-action="fulfil-deletion" data-request="${r.id}">Execute deletion</button>`)
                          : ''}
                      </td>
                    </tr>`)}
                </tbody>
              </table>` : emptyState('No data requests.')}
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Consent by purpose</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <tbody>
                ${Object.entries(CONSENT_PURPOSES).map(([key, def]) => html`
                  <tr>
                    <td>${def.label}<div class="tiny muted">${def.lawfulBasis}</div></td>
                    <td class="num">${formatNumber(consentTotals[key])}
                      <div class="tiny muted">${active.length ? Math.round((consentTotals[key] / active.length) * 100) : 0}%</div></td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Why messages were withheld</h2></div>
          <div class="card__body">
            ${Object.keys(withheldByReason).length ? html`
              <table class="table--compact">
                <tbody>
                  ${Object.entries(withheldByReason).sort((a, b) => b[1] - a[1]).map(([reason, count]) => html`
                    <tr><td>${withholdLabel(reason)}</td><td class="num">${formatNumber(count)}</td></tr>`)}
                </tbody>
              </table>
              <p class="tiny muted" style="margin:10px 0 0">
                Withheld messages are logged as well as sent ones. That log is the evidence that consent
                and suppression were honoured.
              </p>` : emptyState('Nothing withheld yet.')}
          </div>
        </div>

        <form class="card" data-form="send-broadcast">
          <div class="card__head"><h2>Send to followers</h2></div>
          <div class="card__body">
            <div class="field">
              <label for="bc-purpose">Purpose</label>
              <select id="bc-purpose" name="purpose">
                ${Object.entries(CONSENT_PURPOSES).filter(([k]) => k !== 'service').map(([key, def]) =>
                  html`<option value="${key}">${def.label}</option>`)}
              </select>
              <span class="field__hint">Only supporters who consented to this purpose will receive it.</span>
            </div>
            <div class="field"><label for="bc-subject">Subject</label><input id="bc-subject" name="subject" required /></div>
            <div class="field"><label for="bc-body">Message</label><textarea id="bc-body" name="body" required style="min-height:80px"></textarea></div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Send</button></div>
        </form>
      </div>
    </div>`;
}

function withholdLabel(reason) {
  return {
    no_consent: 'No consent for that purpose',
    suppressed: 'Supporter suppressed',
    channel_off: 'Channel switched off',
    minor_commercial_block: 'Under 16 — commercial message blocked',
    feature_flag_off: 'Channel not released yet',
    unknown_fan: 'Unknown supporter'
  }[reason] ?? reason;
}
