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
  const base = `#/c/${tenant.slug}`;
  const fan = fanSession.get(tenant.id);
  if (fan) return { title: 'Follow', ads: [], markup: html`<div class="stack">${notice('ok', 'You already follow this club.', 'Manage what you receive from your account page.')}<a class="btn" href="${base}/account">Go to my account</a></div>` };

  const pending = ctx.pendingRegistration?.[tenant.id] ?? null;
  scope.track('page_view', { route: 'follow', referrer: 'internal' });

  return {
    title: `Follow ${tenant.shortName}`,
    ads: [],
    markup: html`
      <div class="stack" style="max-width:520px;margin:0 auto">
        <h1 style="margin:0;font-size:24px">Follow ${tenant.name}</h1>
        <p class="muted" style="margin:0">
          Join ${formatNumber(followerCount(scope))} supporters. No password — we send a six-digit code to your email.
        </p>

        ${pending ? html`
          <form class="card" data-form="verify-code">
            <div class="card__head"><h2>Enter your code</h2></div>
            <div class="card__body stack">
              ${notice('info', `Code sent to ${pending.email}`,
                `In this demo the code is shown here instead of being emailed: ${pending.demoCode}`)}
              <div class="field">
                <label for="otp">Six-digit code</label>
                <input id="otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required
                       pattern="[0-9]{6}" value="${pending.demoCode}" />
              </div>
              <div class="field">
                <label for="dob">Date of birth <span class="field__hint">(optional)</span></label>
                <input id="dob" name="dateOfBirth" type="date" />
                <span class="field__hint">
                  Used only to apply the minors rule: supporters under 16 are never targeted with sponsor or
                  personalised messages, whatever else is switched on.
                </span>
              </div>
              <button type="submit" class="btn--block">Verify and follow</button>
              <button type="button" class="btn--subtle btn--block" data-action="cancel-registration">Use a different email</button>
            </div>
          </form>` : html`
          <form class="card" data-form="start-registration">
            <div class="card__head"><h2>Your email</h2></div>
            <div class="card__body stack">
              <div class="field">
                <label for="email">Email address</label>
                <input id="email" name="email" type="email" required autocomplete="email" placeholder="you@example.com" />
              </div>
              <button type="submit" class="btn--block">Send my code</button>
              <p class="tiny muted" style="margin:0">
                ${tenant.name} is the controller of your data; Geronimo processes it for the club under contract.
                You choose every optional message on the next screen, and you can withdraw or delete at any time.
              </p>
            </div>
          </form>`}
      </div>`
  };
}

export function accountView(ctx, tenant, scope, visit) {
  const base = `#/c/${tenant.slug}`;
  const fan = fanSession.get(tenant.id);
  if (!fan) {
    return { title: 'Account', ads: [], markup: html`<div class="stack">${notice('info', 'You are not signed in.', 'Follow the club to manage your preferences.')}<a class="btn" href="${base}/follow">Follow ${tenant.shortName}</a></div>` };
  }

  const identity = ctx.platform.store.global('fanIdentities').find((f) => f.id === fan.id);
  if (!identity) {
    fanSession.clear(tenant.id);
    return { title: 'Account', ads: [], markup: notice('info', 'Your data has been deleted.', 'Nothing is held for you at this club any more.') };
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
    title: 'My account',
    ads: [],
    markup: html`
      <div class="stack" style="max-width:720px;margin:0 auto">
        <div class="row row--between">
          <h1 style="margin:0;font-size:24px">Your ${tenant.shortName} account</h1>
          <button class="btn--subtle btn--sm" data-action="sign-out">Sign out</button>
        </div>
        <p class="muted small" style="margin:0">${identity.email} · verified ${formatDate(identity.verifiedAt)}${identity.minor ? ' · under 16' : ''}</p>

        ${suppressed ? notice('warn', 'Messages to you are stopped.',
          'You will not receive anything from this club, regardless of the settings below.') : ''}

        <div class="card">
          <div class="card__head"><h2>Following</h2></div>
          <div class="card__body row row--between">
            <span class="small">${following ? `You follow ${tenant.name}.` : `You no longer follow ${tenant.name}.`}</span>
            <button class="${following ? 'btn--subtle' : ''}" data-action="${following ? 'unfollow' : 'follow'}">
              ${following ? 'Unfollow' : 'Follow again'}
            </button>
          </div>
        </div>

        <form class="card" data-form="save-consent">
          <div class="card__head"><h2>What you receive</h2></div>
          <div class="card__body">
            ${Object.entries(CONSENT_PURPOSES).map(([key, def]) => html`
              <div class="field field--inline">
                <input type="checkbox" id="c-${key}" name="${key}" ${raw(consents[key] ? 'checked' : '')}
                       ${raw(def.required ? 'disabled checked' : '')} />
                <div>
                  <label for="c-${key}">${def.label}${def.required ? ' (required)' : ''}</label>
                  <span class="field__hint">${def.description} · lawful basis: ${def.lawfulBasis}</span>
                </div>
              </div>`)}
            ${identity.minor ? notice('info', 'Some options are unavailable.',
              'Because this account is registered to someone under 16, sponsor and personalised messages are blocked regardless of these settings.') : ''}
          </div>
          <div class="card__foot row row--end"><button type="submit">Save consent</button></div>
        </form>

        <form class="card" data-form="save-channels">
          <div class="card__head"><h2>How we reach you</h2></div>
          <div class="card__body">
            ${Object.entries(CHANNELS).map(([key, def]) => {
              const gated = def.flag && !ctx.platform.flag(def.flag, tenant.id);
              return html`
                <div class="field field--inline">
                  <input type="checkbox" id="ch-${key}" name="${key}" ${raw(prefs[key] ? 'checked' : '')} ${raw(gated ? 'disabled' : '')} />
                  <div>
                    <label for="ch-${key}">${def.label}</label>
                    ${gated ? html`<span class="field__hint">Not available yet — this channel ships in Release ${def.release}.</span>` : ''}
                  </div>
                </div>`;
            })}
          </div>
          <div class="card__foot row row--end"><button type="submit">Save channels</button></div>
        </form>

        <div class="card">
          <div class="card__head"><h2>Your data</h2></div>
          <div class="card__body stack">
            <p class="small muted" style="margin:0">
              You can take a copy of everything ${tenant.name} holds about you, or ask for it to be deleted.
              A deletion request is actioned by the club and confirmed here.
            </p>
            <div class="row">
              <button class="btn--ghost" data-action="request-export">Download my data</button>
              <button class="btn--danger" data-action="request-deletion">Request deletion</button>
            </div>
            ${requests.length ? html`
              <ul class="audit-list">
                ${requests.map((r) => html`<li>
                  <span class="audit-list__action">${r.kind} request</span>
                  <span class="audit-list__meta">Received ${formatDate(r.receivedAt, { withTime: true })} · ${r.state}</span>
                </li>`)}
              </ul>` : ''}
          </div>
        </div>

        ${orders.length ? html`
          <div class="card">
            <div class="card__head"><h2>Your orders</h2></div>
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
            <div class="card__head"><h2>Messages we sent or withheld</h2></div>
            <div class="card__body">
              <ul class="audit-list">
                ${notifications.slice(-6).reverse().map((n) => html`<li>
                  <span class="audit-list__action">${n.kind} · ${n.channel}</span>
                  <span class="audit-list__meta">${formatDate(n.at, { withTime: true })} ·
                    ${n.state === 'sent' ? 'sent' : `withheld (${n.reason})`}</span>
                </li>`)}
              </ul>
              <p class="tiny muted" style="margin:10px 0 0">
                Withheld messages are logged too, so the club can show that your choices were honoured.
              </p>
            </div>
          </div>` : ''}
      </div>`
  };
}
