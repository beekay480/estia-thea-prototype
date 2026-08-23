/**
 * Platform bootstrap.
 *
 * Wires the store, the provider adapters, the realtime bus and the services into
 * one object the UI talks to. Nothing in the UI constructs a service or an adapter
 * directly — that is what keeps a provider swap a one-line change here.
 */

import { Store, Clock } from './store.js';
import { MemoryPersistence, defaultPersistence } from './adapters/persistence.js';
import { createProviders, providerManifest } from './adapters/index.js';
import { RealtimeBus, PubSubTransport, PollingTransport } from './realtime.js';
import { isEnabled as flagEnabled } from './flags.js';
import { seedDemoData } from './seed.js';

import * as tenancy from './services/tenancy.js';
import * as content from './services/content.js';
import * as football from './services/football.js';
import * as audience from './services/audience.js';
import * as commercial from './services/commercial.js';
import * as commerce from './services/commerce.js';
import * as analytics from './services/analytics.js';
import * as ops from './services/ops.js';

export const SEED_SESSION = {
  role: 'super_admin',
  userId: 'user_platform',
  email: 'platform@geronimo.africa',
  name: 'Geronimo platform',
  tenantId: null,
  mfaVerified: true
};

export class Platform {
  constructor({ persistence = null, clock = null, seed = true } = {}) {
    this.clock = clock ?? new Clock();
    this.services = { tenancy, content, football, audience, commercial, commerce, analytics, ops };

    const store = new Store({ persistence: persistence ?? defaultPersistence(), clock: this.clock });
    this.store = store;

    this.providers = createProviders({
      clock: this.clock,
      isEnabled: (key, tenantId = null) => this.flag(key, tenantId)
    });
    this.realtime = new RealtimeBus({ clock: this.clock });

    if (seed && !store.tenants().length) this.seed();
  }

  seed() {
    this.store.reset(null);
    seedDemoData(this.store, SEED_SESSION, this.services);
    simulateAudience(this);
    this.store.emitChange();
    return this;
  }

  /** Feature-flag resolution, always via the tenant so an override is honoured. */
  flag(key, tenantId = null) {
    const tenant = tenantId ? this.store.tenantById(tenantId) : null;
    return flagEnabled(key, tenant);
  }

  flagFor(tenant) {
    return (key) => flagEnabled(key, tenant);
  }

  providerManifest() {
    return providerManifest(this.providers);
  }

  /** Degrade to polling. Exposed in the ops console so the fallback is testable. */
  useTransport(mode) {
    const transport = mode === 'polling'
      ? new PollingTransport(this.clock)
      : new PubSubTransport(this.clock);
    return this.realtime.useTransport(transport);
  }
}

/**
 * Give the demo tenants an audience.
 *
 * This is a simulation of supporter behaviour, not a shortcut around the product:
 * every fan registers through the OTP flow, every impression goes through the ad
 * decision, and every order goes through hosted checkout. If a rule in a service
 * would have refused, the demo data does not contain it either.
 */
export function simulateAudience(platform) {
  const { store, providers, services } = platform;
  const { audience: aud, commercial: comm, commerce: shop } = services;
  const day = 24 * 3600 * 1000;

  const FANS_PER_CLUB = { 'harbour-city-fc': 34, 'sable-rovers': 21, 'atlas-united': 12 };

  store.tenants().forEach((tenant, tenantIndex) => {
    const isEnabled = platform.flagFor(tenant);
    const scope = store.publicScope(tenant.id);
    const count = FANS_PER_CLUB[tenant.slug] ?? 15;

    for (let i = 0; i < count; i += 1) {
      const email = `supporter${i + 1}@${tenant.slug}.example`;
      const started = aud.startRegistration(providers, email);
      const identity = aud.completeRegistration(store, providers, tenant.id, {
        email,
        code: started.demoCode,
        // Roughly one in eight supporters is a minor, so the minors rule is exercised.
        dateOfBirth: i % 8 === 0 ? isoYearsAgo(store.clock.now(), 14) : isoYearsAgo(store.clock.now(), 19 + (i % 30))
      });
      aud.followClub(store, tenant.id, identity.id);
      aud.ensureConsent(store, tenant.id, identity.id, 'match_alerts', i % 5 !== 0, 'registration');
      aud.ensureConsent(store, tenant.id, identity.id, 'club_news', i % 3 !== 0, 'registration');
      aud.ensureConsent(store, tenant.id, identity.id, 'commercial', i % 4 === 0, 'registration');
      if (i % 9 === 0) aud.ensureConsent(store, tenant.id, identity.id, 'match_alerts', false, 'preferences');
      if (i % 11 === 0) aud.suppress(store, tenant.id, identity.id, 'bounced');
    }

    // Page traffic and sponsor delivery, through the real ad decision.
    const routes = ['', 'news', 'fixtures', 'squad', 'shop'];
    const placementForRoute = { '': 'home_hero', news: 'article_inline', fixtures: 'match_sponsor', squad: 'home_leaderboard', shop: 'shop_banner' };
    const visits = 90 - tenantIndex * 25;
    for (let v = 0; v < visits; v += 1) {
      const sessionState = { seen: {} };
      const route = routes[v % routes.length];
      scope.track('page_view', { route: route || 'home', referrer: v % 3 === 0 ? 'search' : 'direct' });

      const selection = comm.selectCreative(scope, placementForRoute[route], sessionState);
      if (selection.unfilled) {
        comm.recordUnfilled(scope, selection.placement?.id ?? 'unknown', selection.unfilled);
      } else {
        comm.recordImpression(scope, {
          campaignId: selection.campaign.id,
          creativeId: selection.creative.id,
          placementId: selection.placement.id
        }, sessionState);
        if (v % 12 === 0) {
          comm.recordClick(scope, {
            campaignId: selection.campaign.id,
            creativeId: selection.creative.id,
            placementId: selection.placement.id
          });
        }
      }
      if (route === 'news') {
        const article = scope.list('contentItems', (c) => c.state === 'published' && c.type === 'article')[v % 4];
        if (article) scope.track('article_view', { contentId: article.id, route: `news/${article.slug}` });
      }
    }

    // Shop orders, through hosted checkout so the fee ledger reconciles.
    const products = scope.list('products');
    const fans = scope.list('clubFollows', (f) => f.active);
    const orderCount = [7, 4, 2][tenantIndex] ?? 3;
    for (let o = 0; o < orderCount; o += 1) {
      const product = products[o % products.length];
      const variants = shop.variantsFor(scope, product.id);
      const variant = variants[o % variants.length];
      const fan = fans[(o * 3) % fans.length];
      const cart = shop.openCart(store, tenant.id, fan?.fanId ?? null);
      shop.addToCart(store, tenant.id, cart.id, { productId: product.id, variantId: variant.id, quantity: 1 });
      const { order } = shop.startCheckout(store, providers, tenant.id, cart.id, {
        email: `supporter${o + 1}@${tenant.slug}.example`,
        name: 'Club supporter',
        address: `${tenant.stadium ?? 'Club store'}, ${tenant.country}`
      });
      const outcome = o === orderCount - 1 ? 'declined' : 'authorised';
      shop.confirmPayment(store, providers, tenant.id, order.id, outcome);
      if (outcome === 'authorised' && o % 3 === 0) {
        const adminSession = { ...SEED_SESSION, tenantId: tenant.id };
        shop.advanceFulfilment(store, adminSession, tenant.id, order.id, 'shipped', `TRK${1000 + o}`);
      }
    }

    // One notification fan-out per club, so consent and suppression counts are real.
    aud.notifyFollowers(store, providers, isEnabled, tenant.id, {
      purpose: 'club_news',
      kind: 'weekly_news',
      subject: `${tenant.shortName}: this week at the club`,
      body: 'Team news, ticket information and the community programme update.'
    });

    // Historic live-latency samples so the reliability gate has evidence before
    // anyone runs a match in the demo.
    const played = scope.list('fixtures', (f) => f.state === 'locked');
    for (const fixture of played) {
      for (const event of scope.list('matchEvents', (e) => e.fixtureId === fixture.id)) {
        const latency = 900 + ((Number(event.id.split('_').pop()) * 137) % 2600);
        scope.track('match_event_delivered', { matchId: fixture.id, matchEventId: event.id, latencyMs: latency });
        platform.realtime.recordLatency(fixture.id, latency);
      }
    }
  });
}

function isoYearsAgo(nowMs, years) {
  return new Date(nowMs - years * 365.25 * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Convenience for tests: a fully seeded in-memory platform on a fixed clock. */
export function createTestPlatform({ at = Date.parse('2026-08-23T09:00:00Z') } = {}) {
  return new Platform({ persistence: new MemoryPersistence(), clock: new Clock(at), seed: true });
}
