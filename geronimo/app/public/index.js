/**
 * Public site controller.
 *
 * Resolves the tenant, renders the requested view inside the club shell, mounts
 * sponsor viewability observers, and wires the actions each view declares.
 */

import { html, setHtml, onAction, onSubmit, onChange, toast, downloadFile, formatMoney } from '../dom.js';
import { observeSponsorUnits } from '../components.js';
import { Router } from '../router.js';
import { clubShell, applyTheme, applyMeta, applyLocale } from './shell.js';
import { fanSession, visitState } from '../fan-session.js';
import { localeChoice, acceptedLanguages } from '../locale-session.js';
import { resolveLocale, translator, isLocale } from '../../core/i18n.js';
import * as views from './views.js';
import { matchView } from './match.js';
import * as shop from './shop.js';
import * as fanViews from './fan.js';

import * as audience from '../../core/services/audience.js';
import * as commerce from '../../core/services/commerce.js';
import * as commercial from '../../core/services/commercial.js';

export function renderPublic(ctx, { slug, view, params = {}, query = {} }) {
  const store = ctx.platform.store;
  const tenant = store.tenantBySlug(slug);
  if (!tenant) return renderMissingClub(ctx, slug);

  applyTheme(tenant);

  // The translator for this render. Views read it from ctx rather than taking it
  // as a parameter, so adding a string to a view does not change its signature.
  ctx.locale = resolveLocale({
    chosen: localeChoice.get(tenant.id),
    tenantLocale: tenant.locale,
    accepted: acceptedLanguages()
  });
  ctx.t = translator(ctx.locale);
  applyLocale(ctx.locale);

  const scope = store.publicScope(tenant.id);
  const isEnabled = ctx.platform.flagFor(tenant);

  const result = pickView(ctx, tenant, scope, view, params, query, isEnabled);
  applyMeta(tenant, { title: result.title, description: result.description });

  const root = ctx.root;
  setHtml(root, clubShell(ctx, tenant, navRouteFor(view), result.markup));
  window.scrollTo(0, 0);

  const teardowns = [];
  const ads = (result.ads ?? []).filter((a) => a && typeof a.measure === 'function');
  teardowns.push(observeSponsorUnits(root, ads));
  if (typeof result.onMount === 'function') {
    const off = result.onMount(root);
    if (typeof off === 'function') teardowns.push(off);
  }
  teardowns.push(wireActions(ctx, tenant, scope, root));
  return () => teardowns.forEach((fn) => fn());
}

function navRouteFor(view) {
  return {
    home: '', news: 'news', article: 'news', fixtures: 'fixtures', match: 'fixtures',
    squad: 'squad', shop: 'shop', product: 'shop', cart: 'shop', checkout: 'shop',
    video: 'video', page: '', follow: '', account: ''
  }[view] ?? '';
}

function pickView(ctx, tenant, scope, view, params, query, isEnabled) {
  const gate = (flag, fn) => (isEnabled(flag) ? fn() : views.notFound(tenant, ctx.t('common.not_found'), ctx.t));
  switch (view) {
    case 'home': return views.homeView(ctx, tenant, scope, visitState);
    case 'news': return gate('cms', () => views.newsView(ctx, tenant, scope, visitState));
    case 'article': return gate('cms', () => views.articleView(ctx, tenant, scope, visitState, params.slug));
    case 'page': return gate('cms', () => views.pageView(ctx, tenant, scope, visitState, params.slug));
    case 'fixtures': return gate('match_centre', () => views.fixturesView(ctx, tenant, scope, visitState));
    case 'match': return gate('match_centre', () => matchView(ctx, tenant, scope, visitState, params.id));
    case 'squad': return gate('match_centre', () => views.squadView(ctx, tenant, scope, visitState));
    case 'video': return views.videoView(ctx, tenant, scope, visitState, query);
    case 'shop': return gate('shop_light', () => shop.shopView(ctx, tenant, scope, visitState));
    case 'product': return gate('shop_light', () => shop.productView(ctx, tenant, scope, visitState, params.id));
    case 'cart': return gate('shop_light', () => shop.cartView(ctx, tenant, scope, visitState));
    case 'checkout': return gate('shop_light', () => shop.checkoutView(ctx, tenant, scope, visitState, params.id));
    case 'follow': return gate('fan_identity', () => fanViews.followView(ctx, tenant, scope, visitState, query));
    case 'account': return gate('fan_identity', () => fanViews.accountView(ctx, tenant, scope, visitState));
    default: return views.notFound(tenant, ctx.t('common.not_found'), ctx.t);
  }
}

// ------------------------------------------------------------------ actions

function wireActions(ctx, tenant, scope, root) {
  const base = `#/c/${tenant.slug}`;
  const store = ctx.platform.store;
  const providers = ctx.platform.providers;
  const isEnabled = ctx.platform.flagFor(tenant);
  const reload = () => Router.go(Router.path().replace(/^#/, ''));

  const offChange = onChange(root, {
    'switch-locale': (el) => {
      if (!isLocale(el.value)) return;
      localeChoice.set(tenant.id, el.value);
      reload();
    }
  });

  const offAction = onAction(root, {
    'sponsor-click': (el) => {
      commercial.recordClick(scope, {
        campaignId: el.dataset.campaign, creativeId: el.dataset.creative, placementId: el.dataset.placement
      });
      window.open(el.getAttribute('href'), '_blank', 'noopener');
    },

    'cancel-registration': () => {
      delete ctx.pendingRegistration?.[tenant.id];
      reload();
    },

    'sign-out': () => {
      fanSession.clear(tenant.id);
      toast('Signed out on this device.');
      Router.go(`/c/${tenant.slug}`);
    },

    follow: () => {
      const fan = fanSession.get(tenant.id);
      audience.followClub(store, tenant.id, fan.id);
      toast(`You follow ${tenant.shortName} again.`, 'ok');
      reload();
    },

    unfollow: () => {
      const fan = fanSession.get(tenant.id);
      audience.unfollowClub(store, tenant.id, fan.id);
      toast('You have stopped following this club.');
      reload();
    },

    'request-export': () => {
      const fan = fanSession.get(tenant.id);
      audience.requestDataExport(store, tenant.id, fan.id);
      // The club actions the request; in the demo it is fulfilled immediately so
      // the supporter can see exactly what is held.
      const payload = audience.buildExport(store, clubOfficerSession(tenant), tenant.id, fan.id);
      downloadFile(`${tenant.slug}-my-data.json`, JSON.stringify(payload, null, 2), 'application/json');
      reload();
    },

    'request-deletion': () => {
      if (!window.confirm(ctx.t('account.confirm_deletion', { club: tenant.name }))) return;
      const fan = fanSession.get(tenant.id);
      const request = audience.requestDeletion(store, tenant.id, fan.id);
      audience.executeDeletion(store, clubOfficerSession(tenant), tenant.id, request.id);
      fanSession.clear(tenant.id);
      toast('Your data has been deleted.', 'ok');
      Router.go(`/c/${tenant.slug}`);
    },

    'remove-line': (el) => {
      const cart = shop.currentCart(ctx, tenant, scope);
      if (cart) commerce.removeFromCart(store, tenant.id, cart.id, el.dataset.variant);
      reload();
    },

    'pay-authorise': (el) => {
      commerce.confirmPayment(store, providers, tenant.id, el.dataset.order, 'authorised');
      const order = scope.get('orders', el.dataset.order);
      notifyOrder(ctx, tenant, order);
      toast('Payment authorised.', 'ok');
      reload();
    },

    'pay-decline': (el) => {
      commerce.confirmPayment(store, providers, tenant.id, el.dataset.order, 'declined');
      toast('Payment declined — stock released.', 'warn');
      reload();
    }
  });

  const offSubmit = onSubmit(root, {
    'start-registration': (data) => {
      try {
        const started = audience.startRegistration(providers, data.email);
        ctx.pendingRegistration = ctx.pendingRegistration ?? {};
        ctx.pendingRegistration[tenant.id] = started;
        reload();
      } catch (error) {
        toast(error.message, 'bad');
      }
    },

    'verify-code': (data) => {
      const pending = ctx.pendingRegistration?.[tenant.id];
      if (!pending) return;
      try {
        const identity = audience.completeRegistration(store, providers, tenant.id, {
          email: pending.email, code: data.code, dateOfBirth: data.dateOfBirth || null
        });
        audience.followClub(store, tenant.id, identity.id);
        audience.setChannelPreference(store, tenant.id, identity.id, 'email', true);
        fanSession.set(tenant.id, { id: identity.id, email: identity.email });
        delete ctx.pendingRegistration[tenant.id];
        toast(`You now follow ${tenant.shortName}. Choose what you receive below.`, 'ok');
        Router.go(`/c/${tenant.slug}/account`);
      } catch (error) {
        toast(error.message, 'bad');
      }
    },

    'save-consent': (data) => {
      const fan = fanSession.get(tenant.id);
      for (const purpose of Object.keys(audience.CONSENT_PURPOSES)) {
        if (audience.CONSENT_PURPOSES[purpose].required) continue;
        audience.ensureConsent(store, tenant.id, fan.id, purpose, purpose in data, 'preferences');
      }
      toast('Your consent choices are saved.', 'ok');
      reload();
    },

    'save-channels': (data) => {
      const fan = fanSession.get(tenant.id);
      for (const channel of Object.keys(audience.CHANNELS)) {
        const def = audience.CHANNELS[channel];
        if (def.flag && !isEnabled(def.flag)) continue;
        audience.setChannelPreference(store, tenant.id, fan.id, channel, channel in data);
      }
      toast('Channel preferences saved.', 'ok');
      reload();
    },

    'add-to-cart': (data) => {
      try {
        let cart = shop.currentCart(ctx, tenant, scope);
        if (!cart) {
          const fan = fanSession.get(tenant.id);
          cart = commerce.openCart(store, tenant.id, fan?.id ?? null);
          visitState.cartByTenant[tenant.id] = cart.id;
        }
        commerce.addToCart(store, tenant.id, cart.id, {
          productId: data.productId, variantId: data.variantId, quantity: Number(data.quantity || 1)
        });
        toast('Added to your basket.', 'ok');
        Router.go(`/c/${tenant.slug}/cart`);
      } catch (error) {
        toast(error.message, 'bad');
      }
    },

    checkout: (data) => {
      try {
        const cart = shop.currentCart(ctx, tenant, scope);
        const { order } = commerce.startCheckout(store, providers, tenant.id, cart.id, data);
        delete visitState.cartByTenant[tenant.id];
        Router.go(`/c/${tenant.slug}/checkout/${order.id}`);
      } catch (error) {
        toast(error.message, 'bad');
      }
    },

    'video-viewer': (data) => {
      const params = new URLSearchParams(Object.entries(data).filter(([, v]) => v));
      Router.go(`/c/${tenant.slug}/video?${params.toString()}`);
    }
  });

  return () => { offAction(); offSubmit(); offChange(); };
}

/**
 * A club-officer session used to action a supporter's own request immediately.
 * In production the club actions it from the admin console; the permission checked
 * is the same one either way, which is why this goes through `scoped()` rather
 * than writing the rows directly.
 */
function clubOfficerSession(tenant) {
  return {
    role: 'club_admin',
    tenantId: tenant.id,
    userId: 'user_self_service',
    email: `data-requests@${tenant.slug}.example`,
    mfaVerified: true
  };
}

function notifyOrder(ctx, tenant, order) {
  if (!order?.fanId) return;
  audience.notifyFan(ctx.platform.store, ctx.platform.providers, ctx.platform.flagFor(tenant), tenant.id, order.fanId, {
    channel: 'email',
    purpose: 'service',
    kind: 'order_confirmation',
    subject: `${tenant.shortName}: order ${order.id} confirmed`,
    body: `Thank you. Your order totalling ${formatMoney(order.totalMinor, order.currency)} is being prepared.`
  });
}

function renderMissingClub(ctx, slug) {
  applyTheme(null);
  applyLocale('en');
  setHtml(ctx.root, html`
    <div class="stack" style="max-width:560px;margin:60px auto;padding:0 16px">
      <h1>No club at that address</h1>
      <p class="muted">There is no tenant with the slug “${slug}”.</p>
      <a class="btn" href="#/">See the clubs on the network</a>
    </div>`);
  return () => {};
}
