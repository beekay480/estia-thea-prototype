/**
 * Application entry point.
 *
 * Builds the platform once, registers the routes and hands each render a teardown
 * hook so live subscriptions (the match centre) and observers (sponsor viewability)
 * are released on navigation rather than accumulating.
 */

import { Platform } from '../core/platform.js';
import { Router } from './router.js';
import { toast } from './dom.js';
import { renderPublic } from './public/index.js';
import { renderNetwork } from './public/network.js';
import { renderAdmin } from './admin/index.js';
import { initPwa } from './pwa.js';

const platform = new Platform();
const ctx = {
  platform,
  root: document.getElementById('app'),
  pendingRegistration: {},
  adminSession: null,
  adminTenantId: null
};

let teardown = () => {};

/** Every route handler goes through here so the previous view is always released. */
function mount(renderer) {
  return (params, query) => {
    try {
      teardown();
    } catch {
      /* a failing teardown must not block the next view */
    }
    try {
      teardown = renderer(params, query) ?? (() => {});
    } catch (error) {
      teardown = () => {};
      console.error(error);
      ctx.root.innerHTML = `<div style="padding:40px;max-width:640px;margin:0 auto">
        <h1>Something went wrong rendering this view</h1>
        <p class="muted">${escapeText(error.message)}</p>
        <p><a href="#/">Back to the club directory</a></p></div>`;
    }
  };
}

function escapeText(value) {
  return String(value).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

const router = new Router();

router
  .add('/', mount(() => renderNetwork(ctx)))

  // --- public club site -----------------------------------------------------
  .add('/c/:slug', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'home' })))
  .add('/c/:slug/news', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'news' })))
  .add('/c/:slug/news/:articleSlug', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'article', params: { slug: p.articleSlug } })))
  .add('/c/:slug/page/:pageSlug', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'page', params: { slug: p.pageSlug } })))
  .add('/c/:slug/fixtures', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'fixtures' })))
  .add('/c/:slug/match/:id', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'match', params: { id: p.id } })))
  .add('/c/:slug/squad', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'squad' })))
  .add('/c/:slug/video', mount((p, q) => renderPublic(ctx, { slug: p.slug, view: 'video', query: q })))
  .add('/c/:slug/shop', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'shop' })))
  .add('/c/:slug/shop/:id', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'product', params: { id: p.id } })))
  .add('/c/:slug/cart', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'cart' })))
  .add('/c/:slug/checkout/:id', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'checkout', params: { id: p.id } })))
  .add('/c/:slug/follow', mount((p, q) => renderPublic(ctx, { slug: p.slug, view: 'follow', query: q })))
  .add('/c/:slug/account', mount((p) => renderPublic(ctx, { slug: p.slug, view: 'account' })))

  // --- admin console --------------------------------------------------------
  .add('/admin', mount(() => renderAdmin(ctx, { section: 'overview' })))
  .add('/admin/:section', mount((p, q) => renderAdmin(ctx, { section: p.section, query: q })))
  .add('/admin/:section/:id', mount((p, q) => renderAdmin(ctx, { section: p.section, id: p.id, query: q })))

  .setNotFound(mount(() => {
    ctx.root.innerHTML = `<div style="padding:60px 16px;max-width:560px;margin:0 auto;text-align:center">
      <h1>Page not found</h1><p><a href="#/">Back to the club directory</a></p></div>`;
    return () => {};
  }));

// Scheduled content becomes published when it falls due, on load and every minute.
function releaseScheduledContent() {
  const { store } = platform;
  for (const tenant of store.tenants()) {
    const session = { role: 'club_admin', tenantId: tenant.id, email: 'scheduler@geronimo.africa', mfaVerified: true };
    try {
      const released = platform.services.content.releaseScheduled(store, session, tenant.id);
      if (released) toast(`${released} scheduled item${released === 1 ? '' : 's'} published for ${tenant.shortName}.`);
    } catch {
      /* a tenant with no scheduled content is the common case */
    }
  }
}

releaseScheduledContent();
setInterval(releaseScheduledContent, 60_000);

initPwa();

if (!window.location.hash) Router.replace('/');
router.start();

// Exposed for console inspection during review and for the acceptance walkthrough.
window.geronimo = { platform, ctx, router };
