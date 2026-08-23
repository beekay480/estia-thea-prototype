/**
 * Follow, consent and the supporter's own data.
 *
 * Registration is email plus a one-time code: no password, low friction, and the
 * verification step is what makes the fan record trustworthy enough to notify.
 *
 * Every optional consent starts *off*. Pre-ticking would make the consent record
 * worthless, and the whole point of the consent log is that it can be produced
 * as evidence.
 */

import { html, raw, formatDate, formatNumber } from '../dom.js';
import { notice, emptyState, pill } from '../components.js';
import { CONSENT_PURPOSES, CHANNELS, consentState, preferencesFor, isSuppressed, followerCount } from '../../core/services/audience.js';
import { fanSession } from '../fan-session.js';

export function followView(ctx, tenant, scope, visit, query) {
  const t = ctx.t;
  const base = `#/c/${tenant.slug}`;
  const fan = fanSession.get(tenant.id);
  if (fan) return { title: t('common.follow_club'), ads: [], markup: html`<div class="stack">${notice('ok', t('follow.already'), t('follow.already_body'))}<a class="btn" href="${base}/account">${t('follow.go_to_account')}</a></div>` };

  const pending = ctx.pendingRegistration?.[tenant.id] ?? null;
  scope.track('page_view', { route: 'follow', referrer: 'internal' });

  return {
    title: t('follow.heading', { club: tenant.shortName }),
    ads: [],
    markup: html`
      <div class="stack" style="max-width:520px;margin:0 auto">
        <h1 style="margin:0;font-size:24px">${t('follow.heading', { club: tenant.name })}</h1>
        <p class="muted" style="margin:0">
          ${t('follow.intro', { count: formatNumber(followerCount(scope)) })}
        </p>

        ${pending ? html`
          <form class="card" data-form="verify-code">
            <div class="card__head"><h2>${t('follow.code_heading')}</h2></div>
            <div class="card__body stack">
              ${notice('info', t('follow.code_sent_to', { email: pending.email }),
                t('follow.demo_code', { code: pending.demoCode }))}
              <div class="field">
                <label for="otp">${t('follow.code_label')}</label>
                <input id="otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required
                       pattern="[0-9]{6}" value="${pending.demoCode}" />
              </div>
              <div class="field">
                <label for="dob">${t('follow.dob_label')} <span class="field__hint">${t('follow.dob_optional')}</span></label>
                <input id="dob" name="dateOfBirth" type="date" />
                <span class="field__hint">${t('follow.dob_hint')}</span>
              </div>
              <button type="submit" class="btn--block">${t('follow.verify')}</button>
              <button type="button" class="btn--subtle btn--block" data-action="cancel-registration">${t('follow.different_email')}</button>
            </div>
          </form>` : html`
          <form class="card" data-form="start-registration">
            <div class="card__head"><h2>${t('follow.email_label')}</h2></div>
            <div class="card__body stack">
              <div class="field">
                <label for="email">${t('follow.email_label')}</label>
                <input id="email" name="email" type="email" required autocomplete="email" placeholder="you@example.com" />
              </div>
              <button type="submit" class="btn--block">${t('follow.send_code')}</button>
              <p class="tiny muted" style="margin:0">${t('follow.controller_note', { club: tenant.name })}</p>
            </div>
          </form>`}
      </div>`
  };
}

export function accountView(ctx, tenant, scope, visit) {
  const t = ctx.t;
  const base = `#/c/${tenant.slug}`;
  const fan = fanSession.get(tenant.id);
  if (!fan) {
    return { title: t('common.my_account'), ads: [], markup: html`<div class="stack">${notice('info', t('account.not_signed_in'), t('account.not_signed_in_body'))}<a class="btn" href="${base}/follow">${t('home.supporters_cta', { club: tenant.shortName })}</a></div>` };
  }

  const identity = ctx.platform.store.global('fanIdentities').find((f) => f.id === fan.id);
  if (!identity) {
    fanSession.clear(tenant.id);
    return { title: t('common.my_account'), ads: [], markup: notice('info', t('account.deleted'), t('account.deleted_body')) };
  }

  const consents = consentState(scope, fan.id);
  const prefs = preferencesFor(scope, fan.id).channels;
  const following = Boolean(scope.find('clubFollows', (f) => f.fanId === fan.id && f.active));
  const suppressed = isSuppressed(scope, fan.id);
  const requests = scope.list('dataRequests', (r) => r.fanId === fan.id);
  const orders = scope.list('orders', (o) => o.fanId === fan.id);
  const notifications = scope.list('notificationEvents', (n) => n.fanId === fan.id);

  scope.track('page_view', { route: 'account', referrer: 'internal' });

  return {
    title: t('common.my_account'),
    ads: [],
    markup: html`
      <div class="stack" style="max-width:720px;margin:0 auto">
        <div class="row row--between">
          <h1 style="margin:0;font-size:24px">${t('account.heading', { club: tenant.shortName })}</h1>
          <button class="btn--subtle btn--sm" data-action="sign-out">${t('common.sign_out')}</button>
        </div>
        <p class="muted small" style="margin:0">${identity.email} · ${t('account.verified', { when: formatDate(identity.verifiedAt) })}${identity.minor ? ` · ${t('account.under_16')}` : ''}</p>

        ${suppressed ? notice('warn', t('account.suppressed_title'), t('account.suppressed_body')) : ''}

        <div class="card">
          <div class="card__head"><h2>${t('account.following_heading')}</h2></div>
          <div class="card__body row row--between">
            <span class="small">${following ? t('account.following_yes', { club: tenant.name }) : t('account.following_no', { club: tenant.name })}</span>
            <button class="${following ? 'btn--subtle' : ''}" data-action="${following ? 'unfollow' : 'follow'}">
              ${following ? t('account.unfollow') : t('account.follow_again')}
            </button>
          </div>
        </div>

        <form class="card" data-form="save-consent">
          <div class="card__head"><h2>${t('account.consent_heading')}</h2></div>
          <div class="card__body">
            ${Object.entries(CONSENT_PURPOSES).map(([key, def]) => html`
              <div class="field field--inline">
                <input type="checkbox" id="c-${key}" name="${key}" ${raw(consents[key] ? 'checked' : '')}
                       ${raw(def.required ? 'disabled checked' : '')} />
                <div>
                  <label for="c-${key}">${t(`consent.${key}.label`)}${def.required ? ` ${t('account.required')}` : ''}</label>
                  <span class="field__hint">${t(`consent.${key}.description`)} · ${t('account.lawful_basis', { basis: def.lawfulBasis })}</span>
                </div>
              </div>`)}
            ${identity.minor ? notice('info', t('account.minor_title'), t('account.minor_body')) : ''}
          </div>
          <div class="card__foot row row--end"><button type="submit">${t('account.save_consent')}</button></div>
        </form>

        <form class="card" data-form="save-channels">
          <div class="card__head"><h2>${t('account.channels_heading')}</h2></div>
          <div class="card__body">
            ${Object.entries(CHANNELS).map(([key, def]) => {
              const gated = def.flag && !ctx.platform.flag(def.flag, tenant.id);
              return html`
                <div class="field field--inline">
                  <input type="checkbox" id="ch-${key}" name="${key}" ${raw(prefs[key] ? 'checked' : '')} ${raw(gated ? 'disabled' : '')} />
                  <div>
                    <label for="ch-${key}">${t(`channel.${key}`)}</label>
                    ${gated ? html`<span class="field__hint">${t('account.channel_gated', { release: def.release })}</span>` : ''}
                  </div>
                </div>`;
            })}
          </div>
          <div class="card__foot row row--end"><button type="submit">${t('account.save_channels')}</button></div>
        </form>

        <div class="card">
          <div class="card__head"><h2>${t('account.data_heading')}</h2></div>
          <div class="card__body stack">
            <p class="small muted" style="margin:0">${t('account.data_body', { club: tenant.name })}</p>
            <div class="row">
              <button class="btn--ghost" data-action="request-export">${t('account.download')}</button>
              <button class="btn--danger" data-action="request-deletion">${t('account.request_deletion')}</button>
            </div>
            ${requests.length ? html`
              <ul class="audit-list">
                ${requests.map((r) => html`<li>
                  <span class="audit-list__action">${r.kind}</span>
                  <span class="audit-list__meta">${t('account.request_received', { when: formatDate(r.receivedAt, { withTime: true }), state: r.state })}</span>
                </li>`)}
              </ul>` : ''}
          </div>
        </div>

        ${orders.length ? html`
          <div class="card">
            <div class="card__head"><h2>${t('account.orders_heading')}</h2></div>
            <div class="card__body">
              <table class="table--compact">
                <thead><tr><th>Order</th><th>Status</th><th>Fulfilment</th></tr></thead>
                <tbody>
                  ${orders.map((o) => html`<tr>
                    <td class="mono">${o.id}</td>
                    <td>${o.paymentState}</td>
                    <td>${o.fulfilmentState.replace('_', ' ')}</td>
                  </tr>`)}
                </tbody>
              </table>
            </div>
          </div>` : ''}

        ${notifications.length ? html`
          <div class="card">
            <div class="card__head"><h2>${t('account.messages_heading')}</h2></div>
            <div class="card__body">
              <ul class="audit-list">
                ${notifications.slice(-6).reverse().map((n) => html`<li>
                  <span class="audit-list__action">${n.kind} · ${n.channel}</span>
                  <span class="audit-list__meta">${formatDate(n.at, { withTime: true })} ·
                    ${n.state === 'sent' ? t('account.sent') : t('account.withheld', { reason: n.reason })}</span>
                </li>`)}
              </ul>
              <p class="tiny muted" style="margin:10px 0 0">${t('account.messages_note')}</p>
            </div>
          </div>` : ''}
      </div>`
  };
}
