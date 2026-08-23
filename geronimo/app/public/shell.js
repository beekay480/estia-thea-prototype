/**
 * Public club site shell.
 *
 * One shell renders every club. The tenant theme is applied as CSS custom
 * properties and the navigation comes from tenant data, so adding a club adds no
 * markup and no CSS — the site-factory requirement.
 */

import { html, raw, formatDate, setFormattingLocale } from '../dom.js';
import { crest } from '../components.js';
import { fanSession } from '../fan-session.js';
import { LOCALES, LOCALE_CODES, directionOf, intlTagFor } from '../../core/i18n.js';

export function clubShell(ctx, tenant, activeRoute, body) {
  const t = ctx.t;
  const base = `#/c/${tenant.slug}`;
  const scope = ctx.platform.store.publicScope(tenant.id);
  const sponsor = tenant.sponsorLockup?.sponsorId ? scope.get('sponsors', tenant.sponsorLockup.sponsorId) : null;
  const fan = fanSession.get(tenant.id);

  const nav = tenant.nav
    .filter((item) => isNavItemEnabled(ctx, tenant, item))
    .map((item) => {
      const href = item.route ? `${base}/${item.route}` : base;
      const active = normalise(activeRoute) === normalise(item.route);
      return html`<a href="${href}" ${raw(active ? 'aria-current="page"' : '')}>${navLabel(t, item)}</a>`;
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
            ? html`<a class="btn btn--onDark btn--sm" href="${base}/account">${t('common.my_account')}</a>`
            : html`<a class="btn btn--onDark btn--sm" href="${base}/follow">${t('common.follow_club')}</a>`}
        </div>
      </div>
    </header>
    <nav class="club-nav" aria-label="Club sections">
      <div class="club-nav__inner">${nav}</div>
    </nav>
    ${tenant.status !== 'live' ? html`
      <div class="notice notice--warn" style="border-radius:0;border-inline:0;border-top:0">
        <div>
          <strong>${t('preview.title')}</strong>
          <div class="small">${t('preview.body')}</div>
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
  const others = ctx.platform.store.tenants().filter((other) => other.id !== tenant?.id && other.status === 'live');
  return html`
    <div class="platform-bar">
      <div class="platform-bar__inner">
        <a class="platform-bar__brand" href="#/">Geronimo<span>.africa</span></a>
        <span class="platform-bar__env">Demo tenant</span>
        <span class="platform-bar__spacer"></span>
        ${others.map((other) => html`<a href="#/c/${other.slug}">${other.shortName}</a>`)}
        <a href="#/admin">Admin console</a>
      </div>
    </div>`;
}

function clubFooter(ctx, tenant) {
  const t = ctx.t;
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
            <a class="tiny" style="color:#cbd5e1" href="${base}/account">${t('footer.your_data')}</a>
            <a class="tiny" style="color:#cbd5e1" href="${base}/page/contact">${t('footer.contact')}</a>
          </div>
        </div>
        <div class="row" style="gap:8px;align-items:center">
          <label class="tiny" for="localePicker" style="color:#cbd5e1">${t('common.language')}</label>
          <select id="localePicker" data-change="switch-locale"
                  style="width:auto;min-height:34px;font-size:13px;background:rgba(255,255,255,.08);color:#fff;border-color:rgba(255,255,255,.2)">
            ${LOCALE_CODES.map((code) => html`
              <option value="${code}" ${raw(code === ctx.locale ? 'selected' : '')}>${LOCALES[code].native}</option>`)}
          </select>
        </div>
        <p class="tiny" style="margin:0;opacity:.7">
          ${t('footer.operated_by', { club: tenant.name })}
          ${t('footer.published_on', { when: formatDate(tenant.launchedAt ?? tenant.createdAt) })}
        </p>
      </div>
    </footer>`;
}

/**
 * A nav item on a standard route gets the translated label. A club that renamed an
 * item, or added one of its own, keeps its own words — those are the club's voice,
 * not the platform's chrome.
 */
const STANDARD_NAV = {
  '': 'nav.home', news: 'nav.news', fixtures: 'nav.fixtures', squad: 'nav.squad',
  shop: 'nav.shop', video: 'nav.video', 'page/academy': 'nav.academy',
  'page/about': 'nav.about', 'page/contact': 'nav.contact'
};

const DEFAULT_LABELS = new Set(['Home', 'News', 'Fixtures', 'Squad', 'Shop', 'Video', 'Academy', 'About the club', 'Contact']);

function navLabel(t, item) {
  const key = STANDARD_NAV[normalise(item.route)];
  if (key && DEFAULT_LABELS.has(item.label)) return t(key);
  return item.label;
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

/**
 * Applies the locale to the document: language, direction and the tag every
 * Intl formatter reads. Called before the club render, and reset by the admin
 * console so the two surfaces do not bleed into each other.
 */
export function applyLocale(locale) {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = directionOf(locale);
  setFormattingLocale(intlTagFor(locale));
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
