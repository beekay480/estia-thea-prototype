/**
 * Public club site shell.
 *
 * One shell renders every club. The tenant theme is applied as CSS custom
 * properties and the navigation comes from tenant data, so adding a club adds no
 * markup and no CSS — the site-factory requirement.
 */

import { html, raw, formatDate } from '../dom.js';
import { crest } from '../components.js';
import { fanSession } from '../fan-session.js';

export function clubShell(ctx, tenant, activeRoute, body) {
  const base = `#/c/${tenant.slug}`;
  const scope = ctx.platform.store.publicScope(tenant.id);
  const sponsor = tenant.sponsorLockup?.sponsorId ? scope.get('sponsors', tenant.sponsorLockup.sponsorId) : null;
  const fan = fanSession.get(tenant.id);

  const nav = tenant.nav
    .filter((item) => isNavItemEnabled(ctx, tenant, item))
    .map((item) => {
      const href = item.route ? `${base}/${item.route}` : base;
      const active = normalise(activeRoute) === normalise(item.route);
      return html`<a href="${href}" ${raw(active ? 'aria-current="page"' : '')}>${item.label}</a>`;
    });

  return html`
    <a class="skip-link" href="#main">Skip to content</a>
    ${platformBar(ctx, tenant)}
    <header class="club-header">
      <div class="club-header__inner">
        ${crest(tenant.crest)}
        <div>
          <p class="club-header__name">${tenant.name}</p>
          <p class="club-header__meta">${tenant.stadium ? `${tenant.stadium} · ` : ''}${tenant.country}${tenant.founded ? ` · est. ${tenant.founded}` : ''}</p>
        </div>
        <div class="club-header__actions">
          ${fan
            ? html`<a class="btn btn--onDark btn--sm" href="${base}/account">My account</a>`
            : html`<a class="btn btn--onDark btn--sm" href="${base}/follow">Follow the club</a>`}
        </div>
      </div>
    </header>
    <nav class="club-nav" aria-label="Club sections">
      <div class="club-nav__inner">${nav}</div>
    </nav>
    ${tenant.status !== 'live' ? html`
      <div class="notice notice--warn" style="border-radius:0;border-left:0;border-right:0;border-top:0">
        <div>
          <strong>Preview — this club site is not published.</strong>
          <div class="small">
            Supporters cannot reach this address yet. Publish it from Site settings in the admin console,
            once the launch checklist clears.
          </div>
        </div>
      </div>` : ''}
    ${sponsor ? html`
      <div class="sponsor-lockup">
        <div class="sponsor-lockup__inner">
          <span>${tenant.sponsorLockup.label ?? 'Official partner'}</span>
          <strong>${sponsor.name}</strong>
        </div>
      </div>` : ''}
    <main id="main">${body}</main>
    ${clubFooter(ctx, tenant)}`;
}

/**
 * The demo bar. It is the one piece of chrome that is not part of a real club
 * site — it exists so a reviewer can move between the three tenants and the admin
 * console without editing the URL.
 */
function platformBar(ctx, tenant) {
  const others = ctx.platform.store.tenants().filter((t) => t.id !== tenant?.id && t.status === 'live');
  return html`
    <div class="platform-bar">
      <div class="platform-bar__inner">
        <a class="platform-bar__brand" href="#/">Geronimo<span>.africa</span></a>
        <span class="platform-bar__env">Demo tenant</span>
        <span class="platform-bar__spacer"></span>
        ${others.map((t) => html`<a href="#/c/${t.slug}">${t.shortName}</a>`)}
        <a href="#/admin">Admin console</a>
      </div>
    </div>`;
}

function clubFooter(ctx, tenant) {
  const base = `#/c/${tenant.slug}`;
  return html`
    <footer style="background:var(--club-secondary);color:#cbd5e1;padding:28px 16px;margin-top:40px">
      <div style="max-width:var(--max);margin:0 auto;display:grid;gap:18px">
        <div class="row row--between" style="align-items:flex-start">
          <div>
            <strong style="color:#fff;display:block">${tenant.name}</strong>
            <span class="tiny">${tenant.stadium ?? ''}${tenant.stadium ? ', ' : ''}${tenant.country}</span>
          </div>
          <div class="row" style="gap:14px">
            <a class="tiny" style="color:#cbd5e1" href="${base}/account">Your data and preferences</a>
            <a class="tiny" style="color:#cbd5e1" href="${base}/page/contact">Contact</a>
          </div>
        </div>
        <p class="tiny" style="margin:0;opacity:.7">
          Official site operated by ${tenant.name} on Geronimo.africa.
          Supporter data is controlled by the club; Geronimo processes it under contract.
          Site published ${formatDate(tenant.launchedAt ?? tenant.createdAt)}.
        </p>
      </div>
    </footer>`;
}

function isNavItemEnabled(ctx, tenant, item) {
  const isEnabled = ctx.platform.flagFor(tenant);
  if (item.route === 'shop') return isEnabled('shop_light');
  if (item.route === 'fixtures') return isEnabled('match_centre');
  if (item.route === 'news') return isEnabled('cms');
  return true;
}

function normalise(route) {
  return String(route ?? '').replace(/^\/+|\/+$/g, '');
}

/** Applies the tenant palette. Called before every club render. */
export function applyTheme(tenant) {
  const root = document.documentElement;
  if (!tenant) {
    root.style.removeProperty('--club-primary');
    root.style.removeProperty('--club-secondary');
    root.style.removeProperty('--club-accent');
    root.style.removeProperty('--club-on-primary');
    return;
  }
  root.style.setProperty('--club-primary', tenant.theme.primary);
  root.style.setProperty('--club-secondary', tenant.theme.secondary);
  root.style.setProperty('--club-accent', tenant.theme.accent);
  root.style.setProperty('--club-on-primary', tenant.theme.onPrimary);
}

/** SEO/document metadata, part of the "pages pass SEO checks" acceptance proof. */
export function applyMeta(tenant, { title = null, description = null } = {}) {
  document.title = title
    ? `${title} | ${tenant?.shortName ?? 'Geronimo.africa'}`
    : (tenant?.seo?.title ?? 'Geronimo.africa');
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', description ?? tenant?.seo?.description ?? 'The club operating system for African football.');
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical && tenant) {
    canonical.setAttribute('href', `https://${tenant.domain ?? tenant.subdomain}/`);
  }
}
