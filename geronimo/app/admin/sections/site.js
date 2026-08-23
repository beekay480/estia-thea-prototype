/**
 * Site settings and the tenant factory.
 *
 * Definition of Done: "A new club tenant can be configured, branded, published and
 * domain-secured without a code deployment." Everything on this screen is data.
 */

import { html, raw, formatDate } from '../../dom.js';
import { pill, notice, emptyState, statCard } from '../../components.js';
import { pageHeader } from '../shell.js';
import { launchBlockers, CLUB_TEMPLATES, DEFAULT_PLACEMENTS, contrastRatio, normaliseSlug } from '../../../core/services/tenancy.js';
import { FLAG_DEFINITIONS, isLocked } from '../../../core/flags.js';
import { isPlatformRole } from '../../../core/rbac.js';

export function siteSection(ctx, scope, tenant) {
  const store = ctx.platform.store;
  const blockers = launchBlockers(store, scope, tenant);
  const canCreate = isPlatformRole(ctx.adminSession.role);
  const ratio = contrastRatio(tenant.theme.primary, tenant.theme.onPrimary);

  return html`
    ${pageHeader('Site settings',
      'Brand, navigation, domain and launch state for this club. No part of this requires a code deployment.',
      canCreate ? html`<button data-action="open-new-club">Create a new club</button>` : null)}

    <div class="grid grid--main">
      <div class="stack">
        <form class="card" data-form="save-theme">
          <div class="card__head"><h2>Identity</h2></div>
          <div class="card__body">
            <div class="grid grid--2">
              <div class="field">
                <label for="primary">Primary colour</label>
                <input id="primary" name="primary" type="color" value="${tenant.theme.primary}" style="height:44px;padding:4px" />
              </div>
              <div class="field">
                <label for="secondary">Secondary colour</label>
                <input id="secondary" name="secondary" type="color" value="${tenant.theme.secondary}" style="height:44px;padding:4px" />
              </div>
              <div class="field">
                <label for="accent">Accent colour</label>
                <input id="accent" name="accent" type="color" value="${tenant.theme.accent}" style="height:44px;padding:4px" />
              </div>
              <div class="field">
                <label for="crest">Crest text</label>
                <input id="crest" name="crest" maxlength="3" value="${tenant.crest}" />
                <span class="field__hint">Stands in for the uploaded crest in this build.</span>
              </div>
            </div>
            ${ratio < 4.5
              ? notice('warn', `Contrast on the primary colour is ${ratio.toFixed(1)}:1`,
                  'WCAG 2.2 AA needs 4.5:1 for body text. The header text colour is chosen automatically, but check the club\'s buttons on a real device.')
              : notice('ok', `Contrast on the primary colour is ${ratio.toFixed(1)}:1`, 'Meets the WCAG 2.2 AA target for text on the club header.')}
          </div>
          <div class="card__foot row row--end"><button type="submit">Save identity</button></div>
        </form>

        <form class="card" data-form="save-seo">
          <div class="card__head"><h2>Domain and search</h2></div>
          <div class="card__body">
            <div class="field">
              <label for="domain">Custom domain</label>
              <input id="domain" name="domain" value="${tenant.domain ?? ''}" placeholder="clubname.com" />
              <span class="field__hint">Leave blank to serve on ${tenant.subdomain}. TLS is issued after verification.</span>
            </div>
            <div class="row" style="margin-bottom:14px">
              ${pill(`Domain: ${tenant.domainState.replace(/_/g, ' ')}`, tenant.domainState === 'verified' ? 'ok' : tenant.domain ? 'warn' : 'ghost')}
              ${pill(`TLS: ${tenant.tlsState.replace(/_/g, ' ')}`, tenant.tlsState === 'issued' ? 'ok' : 'ghost')}
              ${tenant.domain && tenant.domainState !== 'verified'
                ? html`<button type="button" class="btn--subtle btn--sm" data-action="verify-domain">Verify domain now</button>` : ''}
            </div>
            <div class="field">
              <label for="seoTitle">Page title</label>
              <input id="seoTitle" name="seoTitle" value="${tenant.seo.title}" />
            </div>
            <div class="field">
              <label for="seoDescription">Meta description</label>
              <textarea id="seoDescription" name="seoDescription" style="min-height:70px">${tenant.seo.description}</textarea>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Save domain and search</button></div>
        </form>

        <form class="card" data-form="save-nav">
          <div class="card__head"><h2>Navigation</h2></div>
          <div class="card__body">
            <p class="small muted" style="margin:0 0 12px">
              One item per line, as <span class="mono">Label | route</span>. Leave the route blank for the home page.
              Available routes: <span class="mono">news, fixtures, squad, shop, video, page/&lt;slug&gt;</span>.
            </p>
            <div class="field">
              <label class="visually-hidden" for="nav">Navigation items</label>
              <textarea id="nav" name="nav" style="min-height:150px" class="mono">${tenant.nav.map((n) => `${n.label} | ${n.route}`).join('\n')}</textarea>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Save navigation</button></div>
        </form>

        <form class="card" data-form="save-lockup">
          <div class="card__head"><h2>Sponsor lock-up</h2></div>
          <div class="card__body">
            <p class="small muted" style="margin:0 0 12px">Shown site-wide beneath the club navigation.</p>
            <div class="grid grid--2">
              <div class="field">
                <label for="lockupLabel">Label</label>
                <input id="lockupLabel" name="label" value="${tenant.sponsorLockup?.label ?? ''}" placeholder="Official partner" />
              </div>
              <div class="field">
                <label for="lockupSponsor">Sponsor</label>
                <select id="lockupSponsor" name="sponsorId">
                  <option value="">None</option>
                  ${scope.list('sponsors').map((s) => html`<option value="${s.id}" ${raw(s.id === tenant.sponsorLockup?.sponsorId ? 'selected' : '')}>${s.name}</option>`)}
                </select>
              </div>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Save lock-up</button></div>
        </form>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Launch</h2><span class="spacer"></span>
            ${tenant.status === 'live' ? pill('Live', 'ok') : pill('Draft', 'warn')}</div>
          <div class="card__body stack">
            ${tenant.status === 'live'
              ? notice('ok', `Published ${formatDate(tenant.launchedAt)}`, `Serving on ${tenant.domain ?? tenant.subdomain}.`)
              : blockers.length
                ? html`<div class="notice notice--warn"><div><strong>${blockers.length} blocker${blockers.length === 1 ? '' : 's'}</strong>
                    <ul class="small">${blockers.map((b) => html`<li>${b}</li>`)}</ul></div></div>`
                : notice('ok', 'Ready to publish', 'Every launch condition is met.')}
            ${tenant.status === 'live'
              ? ''
              : html`<button class="btn--block" data-action="publish-tenant" ${raw(blockers.length ? 'disabled' : '')}>Publish this club site</button>`}
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Market compliance</h2></div>
          <div class="card__body stack">
            ${tenant.complianceReview?.completedAt ? html`
              ${notice('ok', `${tenant.country} checklist completed`, `Reviewed ${formatDate(tenant.complianceReview.completedAt)} by ${tenant.complianceReview.reviewer}.`)}
              <dl class="tiny muted" style="margin:0;display:grid;grid-template-columns:auto 1fr;gap:3px 10px">
                <dt>Lawful basis</dt><dd style="margin:0">${tenant.complianceReview.lawfulBasis}</dd>
                <dt>Residency</dt><dd style="margin:0">${tenant.complianceReview.dataResidency}</dd>
                <dt>Minors</dt><dd style="margin:0">${tenant.complianceReview.minorsPolicy}</dd>
              </dl>`
              : html`
                ${notice('bad', 'Not completed', `Personal data must not be collected in ${tenant.country} until this is done.`)}
                <form data-form="complete-compliance" class="stack">
                  <div class="field"><label for="lawful">Lawful basis</label><input id="lawful" name="lawfulBasis" required /></div>
                  <div class="field"><label for="residency">Data residency</label><input id="residency" name="dataResidency" required /></div>
                  <div class="field"><label for="minors">Minors policy</label><input id="minors" name="minorsPolicy" required /></div>
                  <button type="submit" class="btn--block">Record the review</button>
                </form>`}
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Inventory placements</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <thead><tr><th>Placement</th><th>Surface</th><th>Active</th></tr></thead>
              <tbody>
                ${scope.list('inventoryPlacements').map((p) => html`
                  <tr><td>${p.label}</td><td>${p.surface}</td><td>${p.active ? '✓' : '—'}</td></tr>`)}
              </tbody>
            </table>
            <p class="tiny muted" style="margin:10px 0 0">Created from the standard template. Adding bespoke placements is a change order.</p>
          </div>
        </div>
      </div>
    </div>

    <dialog id="newClubDialog">
      <form data-form="create-club" method="dialog">
        <div class="modal__head"><h2>Create a club tenant</h2></div>
        <div class="modal__body">
          <p class="small muted" style="margin:0 0 14px">
            This creates the tenant, the standard page set, the placement template, a first team,
            and the onboarding checklist — no deployment, no per-club code.
          </p>
          <div class="field"><label for="nc-name">Club name</label><input id="nc-name" name="name" required /></div>
          <div class="grid grid--2">
            <div class="field"><label for="nc-short">Short name</label><input id="nc-short" name="shortName" /></div>
            <div class="field"><label for="nc-country">Country</label><input id="nc-country" name="country" required placeholder="Nigeria" /></div>
            <div class="field"><label for="nc-currency">Currency</label><input id="nc-currency" name="currency" value="USD" maxlength="3" /></div>
            <div class="field">
              <label for="nc-template">Template</label>
              <select id="nc-template" name="template">
                ${Object.entries(CLUB_TEMPLATES).map(([key, t]) => html`<option value="${key}">${t.label}</option>`)}
              </select>
            </div>
            <div class="field"><label for="nc-primary">Primary colour</label><input id="nc-primary" name="primaryColour" type="color" value="#0b6e4f" style="height:44px;padding:4px" /></div>
            <div class="field"><label for="nc-secondary">Secondary colour</label><input id="nc-secondary" name="secondaryColour" type="color" value="#0b1220" style="height:44px;padding:4px" /></div>
          </div>
          <div class="field"><label for="nc-domain">Custom domain (optional)</label><input id="nc-domain" name="domain" placeholder="clubname.com" /></div>
        </div>
        <div class="modal__foot">
          <button type="button" class="btn--subtle" data-action="close-new-club">Cancel</button>
          <button type="submit">Create tenant</button>
        </div>
      </form>
    </dialog>`;
}

/** Feature flags live under Operations, but the tenant-level view is here. */
export function flagList(ctx, tenant, canEdit) {
  const groups = [['1A', 'Release 1A — Core MVP'], ['2', 'Release 2 — gated'], ['2/3', 'Release 2/3 — gated'], ['3', 'Release 3 — gated'], ['non-goal', 'Explicit non-goals — locked']];
  return html`
    ${groups.map(([release, label]) => {
      const flags = FLAG_DEFINITIONS.filter((f) => f.release === release);
      if (!flags.length) return '';
      return html`
        <div style="margin-bottom:18px">
          <p class="eyebrow" style="margin-bottom:8px">${label}</p>
          <div class="stack">
            ${flags.map((flag) => {
              const on = ctx.platform.flag(flag.key, tenant.id);
              const locked = isLocked(flag.key);
              return html`
                <div class="card"><div class="card__body row row--between">
                  <div style="min-width:0">
                    <strong>${flag.label}</strong>
                    <div class="tiny muted mono">${flag.key}</div>
                    ${flag.gate ? html`<div class="tiny muted" style="margin-top:4px">Gate: ${flag.gate}</div>` : ''}
                  </div>
                  <div class="row" style="gap:8px">
                    ${on ? pill('On', 'ok') : locked ? pill('Locked', 'bad') : pill('Off', 'ghost')}
                    ${canEdit && !locked
                      ? html`<button class="btn--subtle btn--sm" data-action="toggle-flag" data-flag="${flag.key}" data-value="${on ? '0' : '1'}">
                          ${on ? 'Turn off' : 'Turn on'}</button>`
                      : ''}
                  </div>
                </div></div>`;
            })}
          </div>
        </div>`;
    })}`;
}
