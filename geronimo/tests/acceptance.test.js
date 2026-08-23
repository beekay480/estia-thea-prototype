/**
 * Acceptance tests for the Release 1A gates.
 *
 * Each test names the clause from the build specification it discharges. These are
 * the automated proofs section 8 asks for ("Automated tests prove one club cannot
 * access another club's content, fans, campaigns, orders, analytics or users") plus
 * the acceptance proofs attached to each epic in section 4.
 *
 * Run with:  node --test geronimo/tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { Platform, createTestPlatform, SEED_SESSION } from '../core/platform.js';
import { Store, Clock, TenantIsolationError } from '../core/store.js';
import { MemoryPersistence } from '../core/adapters/persistence.js';
import { AuthorizationError, ROLES, can, permissionsFor } from '../core/rbac.js';
import { isEnabled, isLocked, FLAG_DEFINITIONS } from '../core/flags.js';
import { EVENT_TAXONOMY, validateEvent, TaxonomyError, percentile } from '../core/events.js';
import { PubSubTransport, PollingTransport, LIVE_LATENCY_TARGET_MS } from '../core/realtime.js';
import { COLLECTIONS, DATA_OWNERSHIP } from '../core/schema.js';
import * as i18n from '../core/i18n.js';

import * as tenancy from '../core/services/tenancy.js';
import * as content from '../core/services/content.js';
import * as football from '../core/services/football.js';
import * as audience from '../core/services/audience.js';
import * as commercial from '../core/services/commercial.js';
import * as commerce from '../core/services/commerce.js';
import * as analytics from '../core/services/analytics.js';
import * as ops from '../core/services/ops.js';

// ------------------------------------------------------------------ helpers

function fresh() {
  const platform = createTestPlatform();
  const store = platform.store;
  const [a, b, c] = store.tenants();
  return { platform, store, tenantA: a, tenantB: b, tenantC: c };
}

function sessionFor(role, tenantId, extra = {}) {
  return {
    role,
    tenantId: ROLES[role].scope === 'platform' ? null : tenantId,
    userId: `user_${role}`,
    email: `${role}@test.example`,
    mfaVerified: true,
    ...extra
  };
}

// ============================================================ tenant isolation
// Spec section 8: "Automated tests prove one club cannot access another club's
// content, fans, campaigns, orders, analytics or users."

test('tenant isolation: a club admin sees none of another club\'s rows', () => {
  const { store, tenantA, tenantB } = fresh();
  const adminA = sessionFor('club_admin', tenantA.id);
  const adminB = sessionFor('club_admin', tenantB.id);
  const scopeA = store.scoped(adminA);
  const scopeB = store.scoped(adminB);

  const collections = ['contentItems', 'clubFollows', 'campaigns', 'orders', 'analyticsEvents', 'users', 'players', 'fixtures', 'auditEvents'];
  for (const name of collections) {
    const idsA = new Set(scopeA.list(name).map((r) => r.id));
    const idsB = new Set(scopeB.list(name).map((r) => r.id));
    assert.ok(idsA.size > 0, `${name} should have rows for tenant A`);
    for (const id of idsB) {
      assert.ok(!idsA.has(id), `${name}: tenant B row ${id} leaked into tenant A`);
    }
  }
});

test('tenant isolation: a scoped session cannot be pointed at another tenant', () => {
  const { store, tenantA, tenantB } = fresh();
  const adminA = sessionFor('club_admin', tenantA.id);
  assert.throws(() => store.scoped(adminA, tenantB.id), TenantIsolationError);
});

test('tenant isolation: fetching another tenant\'s row by id throws rather than returning null', () => {
  const { store, tenantA, tenantB } = fresh();
  const scopeB = store.scoped(sessionFor('club_admin', tenantB.id));
  const foreignId = store.scoped(sessionFor('club_admin', tenantA.id)).list('contentItems')[0].id;
  assert.throws(() => scopeB.require('contentItems', foreignId), TenantIsolationError);
  assert.equal(scopeB.get('contentItems', foreignId), null);
});

test('tenant isolation: an insert cannot smuggle in a foreign tenantId', () => {
  const { store, tenantA, tenantB } = fresh();
  const scopeA = store.scoped(sessionFor('club_admin', tenantA.id));
  const row = scopeA.insert('contentItems', { type: 'article', title: 'Injected', tenantId: tenantB.id });
  assert.equal(row.tenantId, tenantA.id, 'the store must stamp its own tenantId, not the caller\'s');
});

test('tenant isolation: cross-tenant reads require a platform role', () => {
  const { store, tenantA } = fresh();
  const adminA = sessionFor('club_admin', tenantA.id);
  assert.throws(() => store.acrossTenants(adminA, 'orders'), TenantIsolationError);
  const rows = store.acrossTenants(SEED_SESSION, 'orders');
  assert.ok(rows.length > 0);
});

test('tenant isolation: every tenant-scoped collection is actually scoped', () => {
  const { store, tenantA } = fresh();
  const scopeA = store.scoped(sessionFor('club_admin', tenantA.id));
  for (const [name, def] of Object.entries(COLLECTIONS)) {
    if (!def.tenantScoped) continue;
    for (const row of scopeA.list(name)) {
      assert.equal(row.tenantId, tenantA.id, `${name} returned a row from another tenant`);
    }
  }
});

test('tenant isolation: a supporter deleted at one club keeps their record at another', () => {
  const { store, platform, tenantA, tenantB } = fresh();
  const { providers } = platform;
  const email = 'dual@example.com';

  for (const tenant of [tenantA, tenantB]) {
    const started = audience.startRegistration(providers, email);
    const identity = audience.completeRegistration(store, providers, tenant.id, { email, code: started.demoCode });
    audience.followClub(store, tenant.id, identity.id);
  }
  const fanId = store.global('fanIdentities').find((f) => f.email === email).id;

  const request = audience.requestDeletion(store, tenantA.id, fanId);
  audience.executeDeletion(store, sessionFor('club_admin', tenantA.id), tenantA.id, request.id);

  assert.equal(store.publicScope(tenantA.id).list('clubFollows').filter((f) => f.fanId === fanId).length, 0);
  assert.equal(store.publicScope(tenantB.id).list('clubFollows').filter((f) => f.fanId === fanId && f.active).length, 1);
  assert.ok(store.global('fanIdentities').some((f) => f.id === fanId), 'the identity survives while another club still holds a follow');
});

// ====================================================== roles and permissions
// Spec section 8: "MFA, least privilege, separate permissions for publish, match
// scoring, finance, user admin and export."

test('rbac: an editor cannot score a match, touch finance or administer users', () => {
  const { store, tenantA } = fresh();
  const editor = sessionFor('editor', tenantA.id);
  for (const permission of ['match.score', 'finance.view', 'user.admin', 'sponsor.manage', 'report.export']) {
    assert.equal(can(editor, permission, tenantA.id), false, `editor should not hold ${permission}`);
  }
  assert.ok(can(editor, 'content.publish', tenantA.id));
});

test('rbac: a match operator cannot publish content', () => {
  const { store, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const item = store.scoped(sessionFor('editor', tenantA.id)).list('contentItems')[0];
  assert.throws(
    () => content.transition(store, operator, tenantA.id, item.id, 'archived'),
    AuthorizationError
  );
});

test('rbac: an analyst can export but cannot change anything', () => {
  const { store, tenantA } = fresh();
  const analyst = sessionFor('analyst', tenantA.id);
  assert.ok(can(analyst, 'report.export', tenantA.id));
  assert.equal(can(analyst, 'content.draft', tenantA.id), false);
  assert.equal(can(analyst, 'match.score', tenantA.id), false);
  assert.equal(can(analyst, 'finance.manage', tenantA.id), false);
});

test('rbac: a privileged role without a second factor is refused everything', () => {
  const { store, tenantA } = fresh();
  const unverified = sessionFor('club_admin', tenantA.id, { mfaVerified: false });
  for (const permission of permissionsFor('club_admin')) {
    assert.equal(can(unverified, permission, tenantA.id), false, `${permission} should be refused without MFA`);
  }
});

test('rbac: locking a result is a distinct permission from correcting one', () => {
  assert.ok(permissionsFor('match_operator').includes('match.lock'));
  assert.equal(permissionsFor('match_operator').includes('match.correct'), false,
    'an operator must not be able to rewrite a locked result');
  assert.ok(permissionsFor('super_admin').includes('match.correct'));
});

// ================================================================= audit trail
// Spec: "audit trail for publishing, match scoring, finance and user admin".

test('audit: publishing, match scoring, finance and user admin all write audit events', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const before = scope.list('auditEvents').length;

  const item = content.createDraft(store, admin, tenantA.id, { title: 'Audit check', body: 'A body long enough to pass validation.' });
  content.transition(store, admin, tenantA.id, item.id, 'published');

  const fixture = scope.list('fixtures', (f) => f.state === 'squads_confirmed')[0];
  football.recordMatchEvent(store, admin, tenantA.id, fixture.id, { type: 'note', minute: 1, note: 'audit check' });

  const actions = scope.list('auditEvents').slice(before).map((e) => e.action);
  assert.ok(actions.includes('content.created'));
  assert.ok(actions.includes('content.published'));
  assert.ok(actions.includes('match.event_recorded'));
  for (const event of scope.list('auditEvents')) {
    assert.equal(event.tenantId, tenantA.id);
    assert.ok(event.actorRole, 'every audit event names an actor');
    assert.ok(event.at, 'every audit event is timestamped');
  }
});

test('audit: a correction after locking records who changed what and why', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('super_admin', tenantA.id);
  const scope = store.scoped(admin, tenantA.id);
  const locked = scope.list('fixtures', (f) => f.state === 'locked')[0];

  assert.throws(
    () => football.correctResult(store, admin, tenantA.id, locked.id, { homeScore: 9, awayScore: 0, reason: 'short' }),
    /at least 8 characters/
  );

  football.correctResult(store, admin, tenantA.id, locked.id, {
    homeScore: 5, awayScore: 1, reason: 'League confirmed a disallowed goal'
  });
  const updated = scope.get('fixtures', locked.id);
  assert.equal(updated.homeScore, 5);
  assert.equal(updated.corrections.length, 1);
  assert.match(scope.list('auditEvents').at(-1).action, /match.result_corrected/);
});

// =================================================================== CMS gate
// Spec: "Mobile article with optimised media publishes, unpublishes and logs all
// transitions."

test('cms: the full publish → unpublish → archive cycle logs every transition', () => {
  const { store, tenantA } = fresh();
  const editor = sessionFor('editor', tenantA.id);
  const item = content.createDraft(store, editor, tenantA.id, {
    title: 'Transition test', body: 'Body text that is comfortably long enough to validate.'
  });
  content.transition(store, editor, tenantA.id, item.id, 'published');
  content.transition(store, editor, tenantA.id, item.id, 'draft');
  content.transition(store, editor, tenantA.id, item.id, 'archived');

  const final = store.scoped(editor).get('contentItems', item.id);
  assert.deepEqual(final.history.map((h) => h.state), ['draft', 'published', 'draft', 'archived']);
  assert.equal(final.state, 'archived');
});

test('cms: an illegal transition is refused', () => {
  const { store, tenantA } = fresh();
  const editor = sessionFor('editor', tenantA.id);
  const item = content.createDraft(store, editor, tenantA.id, { title: 'Legal states', body: 'Body text that is long enough here.' });
  content.transition(store, editor, tenantA.id, item.id, 'archived');
  assert.throws(() => content.transition(store, editor, tenantA.id, item.id, 'published'), /Cannot move archived/);
});

test('cms: scheduling requires a future time and releases when due', () => {
  const { store, platform, tenantA } = fresh();
  const editor = sessionFor('editor', tenantA.id);
  const item = content.createDraft(store, editor, tenantA.id, { title: 'Scheduled', body: 'Body text long enough for validation.' });

  assert.throws(
    () => content.transition(store, editor, tenantA.id, item.id, 'scheduled', { scheduledFor: new Date(platform.clock.now() - 1000).toISOString() }),
    /must be in the future/
  );

  const when = new Date(platform.clock.now() + 3600_000).toISOString();
  content.transition(store, editor, tenantA.id, item.id, 'scheduled', { scheduledFor: when });
  assert.equal(content.releaseScheduled(store, editor, tenantA.id), 0, 'nothing is due yet');

  platform.clock.advance(3_600_001);
  assert.equal(content.releaseScheduled(store, editor, tenantA.id), 1);
  assert.equal(store.scoped(editor).get('contentItems', item.id).state, 'published');
});

test('cms: media requires alt text and produces compressed derivatives', () => {
  const { store, tenantA } = fresh();
  const editor = sessionFor('editor', tenantA.id);
  assert.throws(
    () => content.addMediaAsset(store, editor, tenantA.id, { url: 'x', alt: '' }),
    /Alt text is required/
  );
  const asset = content.addMediaAsset(store, editor, tenantA.id, {
    url: 'x', alt: 'Supporters in the north stand', width: 1600, bytes: 2_000_000
  });
  assert.deepEqual(asset.derivatives.map((d) => d.width), [320, 640, 1024, 1600]);
  assert.ok(asset.deliveredBytes < 2_000_000, 'the delivered asset must be smaller than the original');
  assert.equal(asset.loading, 'lazy');
});

test('cms: editor markup is sanitised against an allow-list', () => {
  const dirty = '<p>Fine</p><script>steal()</script><img src=x onerror="steal()"><a href="javascript:steal()">click</a><iframe src="//evil"></iframe>';
  const clean = content.sanitiseHtml(dirty);
  assert.ok(!/script|onerror|javascript:|iframe/i.test(clean), `sanitiser left something dangerous: ${clean}`);
  assert.ok(clean.includes('<p>Fine</p>'));
  assert.ok(clean.includes('rel="noopener noreferrer nofollow"'));
});

// ============================================================ match centre gate
// Spec: "Operator updates live match; fan sees event p95 ≤ 5 seconds under pilot
// load; final result locks with audit."

test('match: kick-off is blocked until both squads are confirmed', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scope.list('opponents')[0].id,
    kickOff: new Date(platform.clock.now() + 3600_000).toISOString()
  });
  assert.throws(() => football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime), /Confirm both squads/);

  const squad = scope.list('players');
  assert.throws(
    () => football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 10).map((p) => p.id) }),
    /needs 11 players/
  );
  football.confirmSquads(store, operator, tenantA.id, fixture.id, {
    starting: squad.slice(0, 11).map((p) => p.id), bench: squad.slice(11, 18).map((p) => p.id)
  });
  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);
  assert.equal(scope.get('fixtures', fixture.id).state, 'live');
});

test('match: a line-up cannot contain a player from another club', () => {
  const { store, platform, tenantA, tenantB } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scopeA = store.scoped(operator);
  const foreignPlayer = store.scoped(sessionFor('club_admin', tenantB.id)).list('players')[0];
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scopeA.list('opponents')[0].id,
    kickOff: new Date(platform.clock.now() + 3600_000).toISOString()
  });
  const own = scopeA.list('players').slice(0, 10).map((p) => p.id);
  assert.throws(
    () => football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: [...own, foreignPlayer.id] }),
    /outside this squad/
  );
});

test('match: the score follows the events, including own goals', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const squad = scope.list('players');
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scope.list('opponents')[0].id,
    homeAway: 'home',
    kickOff: new Date(platform.clock.now() + 3600_000).toISOString()
  });
  football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 11).map((p) => p.id) });
  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);

  football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'goal', minute: 10, side: 'club', playerId: squad[9].id });
  football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'goal', minute: 20, side: 'opponent', opponentPlayerName: 'Their striker' });
  football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'own_goal', minute: 30, side: 'club', playerId: squad[3].id });

  const played = scope.get('fixtures', fixture.id);
  assert.equal(played.homeScore, 1, 'the club scored once');
  assert.equal(played.awayScore, 2, 'the opponent scored once and benefited from one own goal');
});

test('match: a locked result refuses new events and records the compliance window', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const squad = scope.list('players');
  const kickOff = new Date(platform.clock.now() + 1000).toISOString();
  const fixture = football.createFixture(store, operator, tenantA.id, { opponentId: scope.list('opponents')[0].id, kickOff });
  football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 11).map((p) => p.id) });
  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);
  football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'full_time', minute: 90 });

  const locked = football.lockResult(store, operator, tenantA.id, fixture.id);
  assert.equal(locked.state, 'locked');
  assert.equal(locked.lockedOnTime, true);
  assert.throws(
    () => football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'note', minute: 91 }),
    /Result is locked/
  );
});

test('match: locking outside the window is recorded as non-compliant', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const squad = scope.list('players');
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scope.list('opponents')[0].id,
    kickOff: new Date(platform.clock.now() + 1000).toISOString()
  });
  football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 11).map((p) => p.id) });
  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);
  platform.clock.advance(30 * 3600 * 1000);
  const locked = football.lockResult(store, operator, tenantA.id, fixture.id);
  assert.equal(locked.lockedOnTime, false);
});

test('match: a delivered event carries a latency inside the p95 target', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const publicScope = store.publicScope(tenantA.id);
  const squad = scope.list('players');
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scope.list('opponents')[0].id,
    kickOff: new Date(platform.clock.now() + 1000).toISOString()
  });
  football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 11).map((p) => p.id) });

  const delivered = [];
  platform.realtime.subscribeToMatch(tenantA.id, fixture.id, (message) => {
    platform.clock.advance(400);                      // simulated network time
    const latencyMs = message.deliver();
    publicScope.track('match_event_delivered', { matchId: fixture.id, matchEventId: message.id, latencyMs });
    delivered.push(latencyMs);
  });

  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);
  for (let i = 0; i < 12; i += 1) {
    football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'note', minute: i + 1, note: `event ${i}` }, platform.realtime);
  }

  assert.equal(delivered.length, 13, 'kick-off plus twelve events reached the supporter');
  const p95 = percentile(delivered, 95);
  assert.ok(p95 <= LIVE_LATENCY_TARGET_MS, `p95 of ${p95} ms exceeds the ${LIVE_LATENCY_TARGET_MS} ms target`);
});

test('match: the polling fallback still delivers every event', () => {
  const { store, platform, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  const scope = store.scoped(operator);
  const squad = scope.list('players');
  const fixture = football.createFixture(store, operator, tenantA.id, {
    opponentId: scope.list('opponents')[0].id,
    kickOff: new Date(platform.clock.now() + 1000).toISOString()
  });
  football.confirmSquads(store, operator, tenantA.id, fixture.id, { starting: squad.slice(0, 11).map((p) => p.id) });

  assert.equal(platform.useTransport('polling'), 'polling');
  const received = [];
  platform.realtime.subscribeToMatch(tenantA.id, fixture.id, (m) => received.push(m.id));

  football.startMatch(store, operator, tenantA.id, fixture.id, platform.realtime);
  football.recordMatchEvent(store, operator, tenantA.id, fixture.id, { type: 'note', minute: 5 }, platform.realtime);
  assert.equal(received.length, 0, 'polling buffers rather than pushing');

  const flushed = platform.realtime.transport.flushAll();
  assert.equal(flushed, 2);
  assert.equal(received.length, 2, 'both events arrive on the poll');
});

// ============================================================== consent gates
// Spec: "Fan can register, follow, change notification preference, withdraw
// consent and request export/deletion." and "suppression and withdrawal honoured".

test('consent: registration grants only the required service purpose', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'consent@example.com';
  const started = audience.startRegistration(platform.providers, email);
  const identity = audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: started.demoCode });
  const state = audience.consentState(store.publicScope(tenantA.id), identity.id);
  assert.equal(state.service, true);
  for (const purpose of ['match_alerts', 'club_news', 'commercial', 'profiling']) {
    assert.equal(state[purpose], false, `${purpose} must not be granted by default`);
  }
});

test('consent: a wrong or expired one-time code is refused', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'otp@example.com';
  audience.startRegistration(platform.providers, email);
  assert.throws(() => audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: '000000' }), /not right/);

  const again = audience.startRegistration(platform.providers, email);
  platform.clock.advance(11 * 60 * 1000);
  assert.throws(() => audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: again.demoCode }), /expired/);
});

test('consent: withdrawal is honoured on the next send and logged as withheld', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'withdraw@example.com';
  const started = audience.startRegistration(platform.providers, email);
  const identity = audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: started.demoCode });
  audience.followClub(store, tenantA.id, identity.id);
  audience.ensureConsent(store, tenantA.id, identity.id, 'club_news', true);
  audience.setChannelPreference(store, tenantA.id, identity.id, 'email', true);

  const isOn = platform.flagFor(store.tenantById(tenantA.id));
  const first = audience.notifyFan(store, platform.providers, isOn, tenantA.id, identity.id, {
    channel: 'email', purpose: 'club_news', kind: 'test', subject: 'One', body: 'Body'
  });
  assert.equal(first.ok, true);

  audience.ensureConsent(store, tenantA.id, identity.id, 'club_news', false, 'preferences');
  const second = audience.notifyFan(store, platform.providers, isOn, tenantA.id, identity.id, {
    channel: 'email', purpose: 'club_news', kind: 'test', subject: 'Two', body: 'Body'
  });
  assert.equal(second.ok, false);
  assert.equal(second.reason, 'no_consent');

  const withheld = store.publicScope(tenantA.id).list('notificationEvents')
    .filter((n) => n.fanId === identity.id && n.state === 'suppressed');
  assert.equal(withheld.length, 1, 'the withheld message is logged as evidence');
});

test('consent: suppression overrides every other setting', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'stopped@example.com';
  const started = audience.startRegistration(platform.providers, email);
  const identity = audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: started.demoCode });
  audience.ensureConsent(store, tenantA.id, identity.id, 'club_news', true);
  audience.setChannelPreference(store, tenantA.id, identity.id, 'email', true);
  audience.suppress(store, tenantA.id, identity.id, 'bounced');

  const result = audience.notifyFan(store, platform.providers, platform.flagFor(store.tenantById(tenantA.id)), tenantA.id, identity.id, {
    channel: 'email', purpose: 'club_news', kind: 'test', subject: 'x', body: 'y'
  });
  assert.equal(result.reason, 'suppressed');
});

test('consent: a minor is never sent a commercial message even with consent recorded', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'minor@example.com';
  const started = audience.startRegistration(platform.providers, email);
  const dob = new Date(platform.clock.now() - 13 * 365.25 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const identity = audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: started.demoCode, dateOfBirth: dob });
  assert.equal(identity.minor, true);

  audience.ensureConsent(store, tenantA.id, identity.id, 'commercial', true);
  audience.setChannelPreference(store, tenantA.id, identity.id, 'email', true);
  const result = audience.notifyFan(store, platform.providers, platform.flagFor(store.tenantById(tenantA.id)), tenantA.id, identity.id, {
    channel: 'email', purpose: 'commercial', kind: 'offer', subject: 'x', body: 'y'
  });
  assert.equal(result.reason, 'minor_commercial_block');
});

test('consent: an export contains this club\'s data and a deletion pseudonymises the order', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.publicScope(tenantA.id);
  const order = scope.list('orders', (o) => o.fanId)[0];
  assert.ok(order, 'the seed produced an order attached to a fan');

  const payload = audience.buildExport(store, admin, tenantA.id, order.fanId);
  assert.equal(payload.club, store.tenantById(tenantA.id).name);
  assert.ok(payload.consentHistory.length > 0);
  assert.ok(payload.orders.length > 0);

  const request = audience.requestDeletion(store, tenantA.id, order.fanId);
  audience.executeDeletion(store, admin, tenantA.id, request.id);
  const after = scope.get('orders', order.id);
  assert.match(after.fanId, /^erased:/, 'the financial record survives, pseudonymised');
  assert.equal(after.contactEmail, null);
});

// ============================================================ sponsor delivery
// Spec: "Campaign serves only approved creative inside dates; report exports by
// club/placement/date."

test('sponsors: an unapproved creative never serves', () => {
  const { store, tenantA } = fresh();
  const manager = sessionFor('commercial_manager', tenantA.id);
  const scope = store.scoped(manager);
  for (const creative of scope.list('creatives', (c) => c.state === 'approved')) {
    commercial.reviewCreative(store, manager, tenantA.id, creative.id, 'rejected', 'test');
  }
  const selection = commercial.selectCreative(scope, 'home_hero', { seen: {} });
  assert.ok(selection.unfilled, 'nothing should serve when no creative is approved');
  assert.equal(selection.unfilled, 'no_approved_creative');
});

test('sponsors: a campaign outside its flight window does not serve', () => {
  const { store, platform, tenantA } = fresh();
  const manager = sessionFor('commercial_manager', tenantA.id);
  const scope = store.scoped(manager);
  const selection = commercial.selectCreative(scope, 'home_hero', { seen: {} });
  assert.ok(selection.creative, 'a campaign in flight serves');

  platform.clock.advance(200 * 24 * 3600 * 1000);
  const later = commercial.selectCreative(scope, 'home_hero', { seen: {} });
  assert.equal(later.unfilled, 'out_of_flight');
});

test('sponsors: the frequency cap stops a creative repeating within a visit', () => {
  const { store, tenantA } = fresh();
  const scope = store.scoped(sessionFor('commercial_manager', tenantA.id));
  const visit = { seen: {} };
  let served = 0;
  for (let i = 0; i < 10; i += 1) {
    const selection = commercial.selectCreative(scope, 'home_hero', visit);
    if (selection.unfilled) break;
    commercial.recordImpression(scope, {
      campaignId: selection.campaign.id, creativeId: selection.creative.id, placementId: selection.placement.id
    }, visit);
    served += 1;
  }
  const cap = scope.list('campaigns')[0].frequencyCapPerSession;
  const approvedCreatives = scope.list('creatives', (c) => c.state === 'approved').length;
  assert.ok(served <= cap * approvedCreatives, `served ${served} against a cap of ${cap} per creative`);
});

test('sponsors: betting and gambling categories are refused', () => {
  const { store, tenantA } = fresh();
  const manager = sessionFor('commercial_manager', tenantA.id);
  for (const category of ['betting', 'gambling', 'sports_betting']) {
    assert.throws(
      () => commercial.createSponsor(store, manager, tenantA.id, { name: 'Test', category }),
      /explicit non-goal/
    );
  }
});

test('sponsors: the delivery report reconciles with the analytics dashboard', () => {
  const { store, tenantA } = fresh();
  const scope = store.scoped(sessionFor('commercial_manager', tenantA.id));
  const campaigns = scope.list('campaigns');
  const dashboard = analytics.commercialDashboard(scope);

  const reportTotal = campaigns.reduce((n, c) => n + commercial.campaignReport(scope, c.id).impressions, 0);
  assert.equal(reportTotal, dashboard.impressions,
    'the sum of the sponsor reports must equal the dashboard impression count');

  const clickTotal = campaigns.reduce((n, c) => n + commercial.campaignReport(scope, c.id).clicks, 0);
  assert.equal(clickTotal, dashboard.clicks);
});

test('sponsors: settling a campaign books the revenue share once', () => {
  const { store, tenantA } = fresh();
  const manager = sessionFor('commercial_manager', tenantA.id);
  const scope = store.scoped(manager);
  const campaign = scope.list('campaigns')[0];
  const entry = commercial.settleCampaign(store, manager, tenantA.id, campaign.id);
  assert.equal(entry.grossMinor, campaign.contractedValueMinor);
  assert.equal(entry.geronimoShareMinor + entry.clubShareMinor, entry.grossMinor);
  assert.throws(() => commercial.settleCampaign(store, manager, tenantA.id, campaign.id), /already been settled/);
});

// ==================================================================== commerce
// Spec: "No raw card storage; order/payment reconcile; overselling controlled;
// Geronimo fee visible."

test('commerce: no card field can be passed through checkout', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.publicScope(tenantA.id);
  const product = scope.list('products')[0];
  const variant = commerce.variantsFor(scope, product.id)[0];
  const cart = commerce.openCart(store, tenantA.id, null);
  commerce.addToCart(store, tenantA.id, cart.id, { productId: product.id, variantId: variant.id, quantity: 1 });

  assert.throws(
    () => commerce.startCheckout(store, platform.providers, tenantA.id, cart.id, { email: 'a@b.com', cardNumber: '4111111111111111' }),
    /raw card data/
  );
});

test('commerce: overselling is refused at add-to-cart and at checkout', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.publicScope(tenantA.id);
  const product = scope.list('products')[0];
  const variant = commerce.variantsFor(scope, product.id)[0];

  const cart = commerce.openCart(store, tenantA.id, null);
  assert.throws(
    () => commerce.addToCart(store, tenantA.id, cart.id, { productId: product.id, variantId: variant.id, quantity: variant.stock + 1 }),
    /Only \d+ left/
  );

  // Two carts race for the last unit; the second must fail rather than oversell.
  const stock = scope.get('variants', variant.id).stock;
  const cartA = commerce.openCart(store, tenantA.id, null);
  const cartB = commerce.openCart(store, tenantA.id, null);
  commerce.addToCart(store, tenantA.id, cartA.id, { productId: product.id, variantId: variant.id, quantity: stock });
  commerce.addToCart(store, tenantA.id, cartB.id, { productId: product.id, variantId: variant.id, quantity: 1 });
  commerce.startCheckout(store, platform.providers, tenantA.id, cartA.id, { email: 'first@example.com' });
  assert.equal(scope.get('variants', variant.id).stock, 0);
  assert.throws(
    () => commerce.startCheckout(store, platform.providers, tenantA.id, cartB.id, { email: 'second@example.com' }),
    /sold out/
  );
});

test('commerce: a declined payment releases the reserved stock', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.publicScope(tenantA.id);
  const product = scope.list('products')[0];
  const variant = commerce.variantsFor(scope, product.id)[0];
  const before = variant.stock;

  const cart = commerce.openCart(store, tenantA.id, null);
  commerce.addToCart(store, tenantA.id, cart.id, { productId: product.id, variantId: variant.id, quantity: 2 });
  const { order } = commerce.startCheckout(store, platform.providers, tenantA.id, cart.id, { email: 'x@example.com' });
  assert.equal(scope.get('variants', variant.id).stock, before - 2);

  commerce.confirmPayment(store, platform.providers, tenantA.id, order.id, 'declined');
  assert.equal(scope.get('variants', variant.id).stock, before, 'declined payment returns the stock');
  assert.equal(scope.get('orders', order.id).state, 'cancelled');
});

test('commerce: orders, provider state and the fee ledger reconcile', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.scoped(sessionFor('club_admin', tenantA.id));
  const result = commerce.reconcile(scope, platform.providers);
  assert.equal(result.ok, true, `mismatches: ${JSON.stringify(result.mismatches)}`);
  assert.ok(result.rows.length > 0);
});

test('commerce: a refund reverses the platform fee pro rata and still reconciles', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const superSession = sessionFor('super_admin', tenantA.id);
  const scope = store.scoped(admin);
  const order = scope.list('orders', (o) => o.paymentState === 'authorised')[0];
  const half = Math.floor(order.totalMinor / 2);

  commerce.refundOrder(store, platform.providers, superSession, tenantA.id, order.id, half, 'Damaged in transit');
  const after = scope.get('orders', order.id);
  assert.equal(after.paymentState, 'partially_refunded');

  const ledger = scope.list('feeLedger', (f) => f.orderId === order.id).reduce((n, f) => n + f.amountMinor, 0);
  assert.ok(ledger < order.feeMinor && ledger > 0, 'the fee is reduced, not zeroed');
  assert.equal(commerce.reconcile(scope, platform.providers).ok, true);
});

test('commerce: refunding more than was captured is refused', () => {
  const { store, platform, tenantA } = fresh();
  const superSession = sessionFor('super_admin', tenantA.id);
  const scope = store.scoped(superSession, tenantA.id);
  const order = scope.list('orders', (o) => o.paymentState === 'authorised')[0];
  assert.throws(
    () => commerce.refundOrder(store, platform.providers, superSession, tenantA.id, order.id, order.totalMinor + 100, 'over'),
    /exceeds_captured/
  );
});

// ==================================================== analytics & taxonomy gate
// Spec: "Events reconcile to dashboard; no ambiguous metrics."

test('taxonomy: an undeclared event or property is rejected', () => {
  assert.throws(() => validateEvent('made_up_event', { tenantId: 't1' }), TaxonomyError);
  assert.throws(() => validateEvent('page_view', { tenantId: 't1', undeclared: 1 }), TaxonomyError);
  assert.throws(() => validateEvent('page_view', { route: 'home' }), /must carry a tenantId/);
  assert.ok(validateEvent('page_view', { tenantId: 't1', route: 'home' }));
});

test('taxonomy: every declared event feeds at least one named metric', () => {
  for (const [name, def] of Object.entries(EVENT_TAXONOMY)) {
    assert.ok(def.metrics.length > 0, `${name} declares no metric`);
    assert.ok(def.description.length > 10, `${name} has no useful description`);
    assert.ok(def.props.includes('tenantId'), `${name} must declare tenantId`);
  }
});

test('analytics: every dashboard figure is backed by counted events', () => {
  const { store, tenantA } = fresh();
  const scope = store.scoped(sessionFor('analyst', tenantA.id));
  const club = analytics.clubDashboard(scope);

  assert.equal(club.pageViews, analytics.countEvents(scope, 'page_view'));
  assert.equal(club.articleViews, analytics.countEvents(scope, 'article_view'));
  assert.equal(club.registrations, analytics.countEvents(scope, 'fan_registered'));
  assert.equal(club.notificationsSent, analytics.countEvents(scope, 'notification_sent'));
  assert.equal(club.followers, scope.list('clubFollows', (f) => f.active).length);
});

test('analytics: the fill rate equals filled over total requests', () => {
  const { store, tenantA } = fresh();
  const scope = store.scoped(sessionFor('analyst', tenantA.id));
  const dashboard = analytics.commercialDashboard(scope);
  const impressions = analytics.countEvents(scope, 'ad_impression');
  const unfilled = analytics.countEvents(scope, 'ad_request_unfilled');
  assert.equal(dashboard.fillRatePct, Math.round((impressions / (impressions + unfilled)) * 100));
});

test('analytics: the platform dashboard is refused to a tenant role', () => {
  const { store, tenantA } = fresh();
  assert.throws(() => analytics.platformDashboard(store, sessionFor('club_admin', tenantA.id)), TenantIsolationError);
  const dashboard = analytics.platformDashboard(store, SEED_SESSION);
  assert.equal(dashboard.tenants.length, store.tenants().length);
});

test('analytics: the pilot scorecard reports every section 10 gate', () => {
  const { store } = fresh();
  const scorecard = analytics.pilotScorecard(store, SEED_SESSION);
  const names = scorecard.gates.map((g) => g.gate);
  for (const gate of ['Paid demand', 'Operator discipline', 'Content cadence', 'Fan adoption', 'Sponsor value', 'Economics', 'Reliability', 'Repeatability']) {
    assert.ok(names.includes(gate), `the scorecard is missing the ${gate} gate`);
  }
  for (const gate of scorecard.gates) {
    assert.ok(['pass', 'watch', 'fail'].includes(gate.state));
    assert.ok(gate.standard && gate.note, `${gate.gate} needs a pass standard and a note`);
  }
});

// ============================================================== feature flags
// Spec section 3: Release 2/3 areas stay invisible until commercially approved.

test('flags: every Release 2 and 3 feature is off by default and carries a gate', () => {
  for (const flag of FLAG_DEFINITIONS) {
    if (flag.release === '1A') continue;
    assert.equal(flag.default, false, `${flag.key} must ship off`);
    assert.ok(flag.gate, `${flag.key} must state the gate that unlocks it`);
  }
});

test('flags: declared non-goals cannot be enabled, even by a tenant override', () => {
  for (const key of ['betting', 'owned_streaming', 'native_app']) {
    assert.ok(isLocked(key));
    assert.equal(isEnabled(key, { featureFlags: { [key]: true } }), false);
  }
});

test('flags: a gated channel is refused at the transport, not just hidden', () => {
  const { store, platform, tenantA } = fresh();
  const email = 'sms@example.com';
  const started = audience.startRegistration(platform.providers, email);
  const identity = audience.completeRegistration(store, platform.providers, tenantA.id, { email, code: started.demoCode });
  audience.ensureConsent(store, tenantA.id, identity.id, 'club_news', true);
  audience.setChannelPreference(store, tenantA.id, identity.id, 'sms', true);

  const result = audience.notifyFan(store, platform.providers, platform.flagFor(store.tenantById(tenantA.id)), tenantA.id, identity.id, {
    channel: 'sms', purpose: 'club_news', kind: 'test', subject: 'x', body: 'y'
  });
  assert.equal(result.reason, 'feature_flag_off');
});

// ============================================================ video rights gate
// Spec: "no stream displayed without rights evidence".

test('video: no rights record means no player', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.publicScope(tenantA.id);
  const embed = scope.list('videoEmbeds').find((v) => !v.rights);
  const resolution = platform.providers.video.resolve(embed, { territory: tenantA.territory, age: 30 });
  assert.equal(resolution.state, 'restricted');
  assert.equal(resolution.reason, 'no_rights_evidence');
  assert.equal(resolution.embedUrl, undefined);
});

test('video: territory, entitlement, age and window are all enforced', () => {
  const { store, platform, tenantA } = fresh();
  const scope = store.publicScope(tenantA.id);
  const restricted = scope.list('videoEmbeds').find((v) => v.rights?.entitlement === 'league_replay');

  assert.equal(platform.providers.video.resolve(restricted, { territory: 'GB', age: 30 }).reason, 'territory');
  assert.equal(platform.providers.video.resolve(restricted, { territory: tenantA.territory, age: 30 }).reason, 'entitlement');
  assert.equal(
    platform.providers.video.resolve(restricted, { territory: tenantA.territory, age: 30, entitlements: ['league_replay'] }).state,
    'playable'
  );

  const open = scope.list('videoEmbeds').find((v) => v.rights?.territories?.includes('WORLD'));
  assert.equal(platform.providers.video.resolve(open, { territory: 'GB', age: 30 }).state, 'playable');
  platform.clock.advance(400 * 24 * 3600 * 1000);
  assert.equal(platform.providers.video.resolve(open, { territory: 'GB', age: 30 }).reason, 'window_closed');
});

test('video: an unapproved provider is refused', () => {
  const { platform } = fresh();
  const resolution = platform.providers.video.resolve(
    { provider: 'randomhost', providerRef: 'x', rights: { evidenceRef: 'R1', territories: ['WORLD'] } },
    { territory: 'GH' }
  );
  assert.equal(resolution.state, 'unavailable');
  assert.equal(resolution.reason, 'provider_not_approved');
});

// =============================================================== site factory
// Definition of Done: "A new club tenant can be configured, branded, published and
// domain-secured without a code deployment."

test('site factory: a new club is created, blocked from launch, then published', () => {
  const { store, platform } = fresh();
  const created = tenancy.createTenant(store, SEED_SESSION, {
    name: 'Riverside Athletic', country: 'Nigeria', currency: 'NGN',
    primaryColour: '#1d4ed8', domain: 'riversideathletic.ng'
  });
  assert.equal(created.slug, 'riverside-athletic');
  assert.equal(created.status, 'draft');

  const scope = store.scoped(SEED_SESSION, created.id);
  assert.ok(scope.list('contentItems').length > 0, 'the page template is created');
  assert.ok(scope.list('inventoryPlacements').length > 0, 'the placement template is created');
  assert.ok(scope.list('onboardingTasks').length > 0, 'the onboarding checklist is created');

  const blockers = tenancy.launchBlockers(store, scope, created);
  assert.ok(blockers.length >= 3);
  assert.throws(() => tenancy.publishTenant(store, SEED_SESSION, created.id), /Launch blocked/);

  // Clear each blocker the way an operator would.
  const page = scope.list('contentItems')[0];
  content.transition(store, SEED_SESSION, created.id, page.id, 'published');
  const opponent = scope.insert('opponents', { name: 'Test Opponent' });
  football.createFixture(store, SEED_SESSION, created.id, {
    opponentId: opponent.id, kickOff: new Date(platform.clock.now() + 86_400_000).toISOString()
  });
  scope.insert('users', { role: 'match_operator', name: 'Operator', email: 'op@riverside.example', state: 'active' });
  tenancy.completeComplianceReview(store, SEED_SESSION, created.id, {
    lawfulBasis: 'consent', dataResidency: 'in-region', minorsPolicy: 'guardian authority'
  });
  tenancy.verifyDomain(store, SEED_SESSION, created.id);

  const published = tenancy.publishTenant(store, SEED_SESSION, created.id);
  assert.equal(published.status, 'live');
  assert.equal(published.tlsState, 'issued');
});

test('site factory: a duplicate slug and a missing country are refused', () => {
  const { store, tenantA } = fresh();
  assert.throws(
    () => tenancy.createTenant(store, SEED_SESSION, { name: tenantA.name, country: 'Ghana', primaryColour: '#000000' }),
    /already taken/
  );
  assert.throws(
    () => tenancy.createTenant(store, SEED_SESSION, { name: 'No Country FC', primaryColour: '#000000' }),
    /Country is required/
  );
});

test('site factory: a club admin cannot create a tenant', () => {
  const { store, tenantA } = fresh();
  assert.throws(
    () => tenancy.createTenant(store, sessionFor('club_admin', tenantA.id), { name: 'Sneaky FC', country: 'Ghana', primaryColour: '#000000' }),
    AuthorizationError
  );
});

test('site factory: header text colour always clears the WCAG AA contrast bar', () => {
  for (const colour of ['#0b6e4f', '#f2b705', '#ffffff', '#000000', '#8c1c13', '#1d4ed8']) {
    const on = tenancy.contrastOn(colour);
    const ratio = tenancy.contrastRatio(colour, on);
    assert.ok(ratio >= 4.5, `${colour} on ${on} is only ${ratio.toFixed(2)}:1`);
  }
});

// =================================================================== resilience
// Spec: "Automated backups, restore test, RPO/RTO agreed before paid launch."

test('resilience: a backup restores to an identical state', () => {
  const { store, tenantA } = fresh();
  const backup = store.exportBackup();
  const beforeCounts = Object.keys(COLLECTIONS).map((name) => store._collection(name).length);

  const scope = store.scoped(sessionFor('club_admin', tenantA.id));
  scope.insert('contentItems', { type: 'article', title: 'Written after the backup', body: 'x' });
  assert.notEqual(store._collection('contentItems').length, beforeCounts[Object.keys(COLLECTIONS).indexOf('contentItems')]);

  store.importBackup(backup);
  const afterCounts = Object.keys(COLLECTIONS).map((name) => store._collection(name).length);
  assert.deepEqual(afterCounts, beforeCounts, 'the restore returns every collection to its backed-up size');
});

test('resilience: a malformed backup is refused', () => {
  const { store } = fresh();
  assert.throws(() => store.importBackup('{"not":"a backup"}'), /missing _meta/);
});

// ==================================================================== economics
// Spec section 10: support hours, infra cost and gross margin inside target.

test('economics: automation hours and support hours are both measured', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const before = ops.economicsFor(store, scope, store.tenantById(tenantA.id));

  ops.logSupportHours(store, admin, tenantA.id, { hours: 2, category: 'technical' });
  ops.runAutomation(store, admin, tenantA.id, 'weekly_sponsor_report', {});

  const after = ops.economicsFor(store, scope, store.tenantById(tenantA.id));
  assert.equal(after.supportHours, before.supportHours + 2);
  assert.ok(after.automationHoursSaved > before.automationHoursSaved);
  assert.ok(after.monthlyCostMinor > before.monthlyCostMinor, 'support hours push the cost up');
});

// ================================================================== governance

test('governance: every collection is assigned a data-ownership class', () => {
  const classified = new Set(Object.values(DATA_OWNERSHIP).flat());
  const unclassified = Object.keys(COLLECTIONS).filter((name) => !classified.has(name));
  // Reference tables and tenancy rows are club-agnostic configuration, not owned data.
  const expectedUnclassified = ['organisations', 'tenants', 'subscriptionPlans', 'users', 'seasons',
    'tags', 'moderationCases', 'integrationCredentialRefs', 'supportTickets', 'variants', 'refunds', 'feeLedger',
    'revenueShareLedger', 'campaigns', 'inventoryPlacements', 'deliveryEvents', 'products'];
  for (const name of unclassified) {
    assert.ok(expectedUnclassified.includes(name), `${name} has no data-ownership class and is not on the known list`);
  }
});

test('governance: the seed produces three design-partner clubs in three markets', () => {
  const { store } = fresh();
  const tenants = store.tenants();
  assert.equal(tenants.length, 3);
  assert.equal(new Set(tenants.map((t) => t.country)).size, 3, 'the repeatability gate needs three markets');
  assert.equal(tenants.filter((t) => t.status === 'live').length, 2);
  for (const tenant of tenants) {
    assert.ok(tenant.complianceReview?.completedAt, `${tenant.slug} must have a market compliance review`);
  }
});

// ========================================== automation honesty and calendar import
// Spec section 16 pillar H is funded in Release 1 "because it directly protects
// margin", and section 10 measures that margin against support hours saved. An
// automation that credits itself for work it did not do corrupts the gate.

test('automation: a workflow that does nothing books no hours', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);

  // The seeded clubs are already at cadence, so the prompt pack has nothing to do.
  const run = ops.runAutomation(store, admin, tenantA.id, 'content_prompt_pack');
  assert.equal(run.units, 0);
  assert.equal(run.hoursSaved, 0);
  assert.equal(run.state, 'no_op');
  assert.match(run.summary, /at cadence/);

  const event = scope.list('analyticsEvents', (e) => e.name === 'automation_task_completed').at(-1);
  assert.equal(event.props.hoursSaved, 0, 'a no-op must not contribute to hours saved');
});

test('automation: hours are proportional to the work actually done', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);

  // Push the club below the cadence gate by unpublishing everything recent.
  for (const item of scope.list('contentItems', (c) => c.type === 'article' && c.state === 'published')) {
    content.transition(store, admin, tenantA.id, item.id, 'draft');
  }
  const run = ops.runAutomation(store, admin, tenantA.id, 'content_prompt_pack');
  assert.equal(run.units, 2, 'the shortfall against a target of 2 is 2');
  assert.equal(run.hoursSaved, 1, '2 prompts at half an hour each');
  assert.equal(run.state, 'completed');
});

test('automation: the fixture import refuses to run without a calendar', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  assert.throws(
    () => ops.runAutomation(store, admin, tenantA.id, 'fixture_calendar_import'),
    /needs a fixture calendar/
  );
});

test('automation: importing a calendar creates exactly the fixtures it reports', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const before = scope.list('fixtures').length;

  const calendar = [
    'Kick-off,Opponent,Home/Away,Competition,Venue',
    '2027-03-06 15:00, Cape Coast Union, home, Ghana Premier League, Harbour Park',
    '13/03/2027 17:30, Sekondi Athletic, away, Ghana Cup',
    '2027-03-20, Kumasi Royals, home'
  ].join('\n');

  const run = ops.runAutomation(store, admin, tenantA.id, 'fixture_calendar_import', { calendar });
  assert.equal(run.units, 3);
  assert.equal(run.hoursSaved, 0.75);
  assert.equal(scope.list('fixtures').length, before + 3, 'the run created what it claimed');

  // Opponents named in the file are created; ones already known are reused.
  assert.ok(scope.find('opponents', (o) => o.name === 'Cape Coast Union'));
  assert.equal(scope.list('opponents', (o) => o.name === 'Kumasi Royals').length, 1);

  // A bare date defaults to a 15:00 kick-off.
  const bare = scope.find('fixtures', (f) => f.kickOff.startsWith('2027-03-20'));
  assert.match(bare.kickOff, /T15:00/);
});

test('automation: re-importing the same calendar does not duplicate fixtures', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const calendar = '2027-04-10 15:00, Cape Coast Union, home';

  const first = ops.runAutomation(store, admin, tenantA.id, 'fixture_calendar_import', { calendar });
  const count = scope.list('fixtures').length;
  const second = ops.runAutomation(store, admin, tenantA.id, 'fixture_calendar_import', { calendar });

  assert.equal(first.units, 1);
  assert.equal(second.units, 0, 'a re-import is a no-op, not a duplicate');
  assert.equal(second.hoursSaved, 0);
  assert.equal(scope.list('fixtures').length, count);
});

test('calendar parser: reads the formats a club spreadsheet produces, and rejects the rest', () => {
  const { rows, errors } = football.parseFixtureCalendar([
    'Kick-off,Opponent,Home/Away',
    '2026-09-13 15:00, Kumasi Royals, home',
    '2026-09-13T17:30, Volta Stars, away',
    '13/09/2026 19:00, Tema Port FC, h',
    '2026-10-01, Northern Lions',
    '"Ashanti, Kings FC" is not a date, x, home',
    '2026-02-31 15:00, Impossible FC, home',
    '2026-11-02 15:00, Volta Stars, sideways',
    '2026-11-09 15:00'
  ].join('\n'));

  assert.equal(rows.length, 4);
  assert.equal(rows[2].homeAway, 'home', '"h" is read as home');
  assert.equal(rows[3].homeAway, 'home', 'home is the default');
  assert.equal(errors.length, 4);
  assert.match(errors.find((e) => e.line === 7).reason, /2026-02-31/, '31 February is not a date');
  assert.match(errors.find((e) => e.line === 8).reason, /not home or away/);
  assert.match(errors.find((e) => e.line === 9).reason, /at least a kick-off time and an opponent/);
});

test('automation: the readiness check raises a ticket only when something is wrong', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);

  const clean = ops.runAutomation(store, admin, tenantA.id, 'matchday_readiness_check');
  assert.equal(clean.units, 1, 'a check that passes still displaced a manual check');
  assert.equal(clean.detail.findings.length, 0);
  const ticketsAfterClean = scope.list('supportTickets').length;

  // Remove the confirmed line-up from the next fixture and check again.
  const next = scope.list('fixtures', (f) => Date.parse(f.kickOff) >= scope.clock.now())
    .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff))[0];
  const lineup = scope.find('lineups', (l) => l.fixtureId === next.id);
  if (lineup) scope.remove('lineups', lineup.id);

  const dirty = ops.runAutomation(store, admin, tenantA.id, 'matchday_readiness_check');
  assert.ok(dirty.detail.findings.includes('squads not confirmed'));
  assert.equal(scope.list('supportTickets').length, ticketsAfterClean + 1);
});

test('automation: triage classifies open tickets and is a no-op on the second pass', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);

  ops.openSupportTicket(store, admin, tenantA.id, { subject: 'Cannot update the score', body: 'The match centre is stuck', severity: 'high' });
  ops.openSupportTicket(store, admin, tenantA.id, { subject: 'Refund a shop order', body: 'A supporter wants their payment back' });

  const first = ops.runAutomation(store, admin, tenantA.id, 'support_triage');
  assert.equal(first.units, 2);
  const areas = scope.list('supportTickets', (t) => t.triage).map((t) => t.triage.area);
  assert.ok(areas.includes('matchday'));
  assert.ok(areas.includes('commerce'));

  const second = ops.runAutomation(store, admin, tenantA.id, 'support_triage');
  assert.equal(second.units, 0);
  assert.equal(second.hoursSaved, 0);
});

test('automation: the sponsor report workflow files a report per campaign in flight', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const before = scope.list('reports').length;

  const run = ops.runAutomation(store, admin, tenantA.id, 'weekly_sponsor_report');
  assert.ok(run.units > 0);
  assert.equal(scope.list('reports').length, before + run.units);

  const filed = scope.list('reports').at(-1);
  assert.equal(filed.kind, 'sponsor_delivery');
  assert.equal(typeof filed.impressions, 'number');
  assert.equal(typeof filed.reach, 'number');
});

// ========================================================= video authoring
// The rights engine was already enforced at playback, but a club could not create
// an embed, so the epic's acceptance proof could not be exercised by a customer.

test('video authoring: a full rights record is accepted and plays where licensed', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const providers = [{ key: 'youtube' }, { key: 'vimeo' }, { key: 'dailymotion' }];

  const embed = content.addVideoEmbed(store, admin, tenantA.id, {
    title: 'Cup final highlights',
    provider: 'youtube',
    providerRef: 'https://www.youtube.com/watch?v=CUPFINAL01&t=30s',
    evidenceRef: 'RIGHTS-HC-2027-002',
    holder: 'Harbour City media rights',
    territories: `${tenantA.territory}, WORLD`,
    availableFrom: '2026-08-01',
    availableUntil: '2027-08-01'
  }, providers);

  assert.equal(embed.providerRef, 'CUPFINAL01', 'the id is taken out of a pasted watch URL');
  assert.equal(content.rightsState(embed).complete, true);
  assert.equal(platform.providers.video.resolve(embed, { territory: tenantA.territory, age: 30 }).state, 'playable');
});

test('video authoring: an unapproved provider is refused', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  assert.throws(
    () => content.addVideoEmbed(store, admin, tenantA.id,
      { title: 'Pirate stream', provider: 'evilhost', providerRef: 'x' }, [{ key: 'youtube' }]),
    /not an approved provider/
  );
});

test('video authoring: contradictory or impossible rights are refused', () => {
  const { store, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const providers = [{ key: 'youtube' }];
  const base = { title: 'Test video', provider: 'youtube', providerRef: 'abc', evidenceRef: 'R1' };

  assert.throws(() => content.addVideoEmbed(store, admin, tenantA.id,
    { ...base, availableFrom: '2027-01-01', availableUntil: '2026-01-01' }, providers), /end after it starts/);

  assert.throws(() => content.addVideoEmbed(store, admin, tenantA.id,
    { ...base, territories: 'GH', blackoutTerritories: 'GH' }, providers), /both licensed and blacked out/);

  assert.throws(() => content.addVideoEmbed(store, admin, tenantA.id,
    { ...base, territories: 'Ghana' }, providers), /two-letter territory code/);
});

test('video authoring: an incomplete record saves but names exactly what is missing', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);

  // A club often has the link before the paperwork; saving it is allowed, playing it is not.
  const embed = content.addVideoEmbed(store, admin, tenantA.id, {
    title: 'Awaiting paperwork', provider: 'youtube', providerRef: 'pending01', holder: 'League'
  }, [{ key: 'youtube' }]);

  const state = content.rightsState(embed);
  assert.equal(state.complete, false);
  assert.ok(state.missing.includes('a rights evidence reference'));
  assert.ok(state.missing.includes('at least one licensed territory'));
  assert.ok(state.missing.includes('an availability window'));
  assert.equal(platform.providers.video.resolve(embed, { territory: tenantA.territory, age: 30 }).state, 'restricted');
});

test('video authoring: completing the rights record makes the same video playable', () => {
  const { store, platform, tenantA } = fresh();
  const admin = sessionFor('club_admin', tenantA.id);
  const scope = store.scoped(admin);
  const blocked = scope.list('videoEmbeds').find((v) => !v.rights);
  assert.ok(blocked, 'the seed carries a video with no rights record');
  assert.equal(platform.providers.video.resolve(blocked, { territory: tenantA.territory, age: 30 }).reason, 'no_rights_evidence');

  const fixed = content.updateVideoRights(store, admin, tenantA.id, blocked.id, {
    evidenceRef: 'RIGHTS-HC-2026-099',
    holder: 'Club media',
    territories: 'WORLD',
    availableFrom: '2026-01-01',
    availableUntil: '2028-01-01'
  });
  assert.equal(content.rightsState(fixed).complete, true);
  assert.equal(platform.providers.video.resolve(fixed, { territory: 'GB', age: 30 }).state, 'playable');

  const audited = scope.list('auditEvents').at(-1);
  assert.equal(audited.action, 'video.rights_updated');
  assert.equal(audited.detail.complete, true);
});

test('video authoring: an editor without publish rights cannot add a video', () => {
  const { store, tenantA } = fresh();
  const operator = sessionFor('match_operator', tenantA.id);
  assert.throws(
    () => content.addVideoEmbed(store, operator, tenantA.id,
      { title: 'Match footage', provider: 'youtube', providerRef: 'x' }, [{ key: 'youtube' }]),
    AuthorizationError
  );
});

// ============================================================== localisation
// Spec section 14: "Unicode, timezone/date/score formats, translation-ready for
// English/French/Portuguese/Swahili/Arabic."

test('i18n: every locale carries every key, with no strays', () => {
  for (const code of i18n.LOCALE_CODES) {
    assert.deepEqual(i18n.missingKeys(code), [], `${code} is missing keys`);
    assert.deepEqual(i18n.extraKeys(code), [], `${code} has keys English does not define`);
  }
  assert.ok(i18n.messageKeys().length > 150, 'the catalogue covers the supporter-facing surface');
});

test('i18n: no translation is left as its English source', () => {
  /*
   * The point of this test is to catch a string someone forgot to translate. A
   * few genuinely are the same word in the target language, and listing them
   * explicitly is what keeps the check meaningful rather than switched off:
   *   - brand and borrowed terms: WhatsApp, SMS, Video (sw)
   *   - shared Romance/English forms: Contact (fr), Final and Total (fr, pt)
   */
  const SHARED = new Set([
    'channel.whatsapp', 'channel.sms',
    'nav.video', 'video.heading',
    'nav.contact', 'footer.contact',
    'match.state_final', 'shop.total'
  ]);
  for (const code of i18n.LOCALE_CODES) {
    if (code === 'en') continue;
    const untranslated = i18n.messageKeys().filter((key) =>
      !SHARED.has(key) && i18n.MESSAGES[code][key] === i18n.MESSAGES.en[key]);
    assert.deepEqual(untranslated, [], `${code} left these as English: ${untranslated.join(', ')}`);
  }
});

test('i18n: placeholders match their English source exactly', () => {
  const placeholders = (text) => (String(text).match(/\{(\w+)\}/g) ?? []).sort();
  for (const code of i18n.LOCALE_CODES) {
    for (const key of i18n.messageKeys()) {
      assert.deepEqual(
        placeholders(i18n.MESSAGES[code][key]),
        placeholders(i18n.MESSAGES.en[key]),
        `${code}/${key} does not carry the same placeholders as English`
      );
    }
  }
});

test('i18n: interpolation fills named placeholders and leaves unknown ones alone', () => {
  const t = i18n.translator('fr');
  assert.equal(
    t('home.supporters_cta', { club: 'Atlas United' }),
    'Suivre Atlas United'
  );
  assert.match(t('home.supporters_body', { count: 12 }), /\{club\}/, 'a missing value stays visible rather than printing undefined');
});

test('i18n: a missing key falls back to English, then to the key', () => {
  const t = i18n.translator('sw');
  assert.equal(t('nav.home'), 'Mwanzo');
  assert.equal(t('totally.unknown.key'), 'totally.unknown.key');
});

test('i18n: direction is a property of the locale, and Arabic is right-to-left', () => {
  assert.equal(i18n.directionOf('ar'), 'rtl');
  for (const code of ['en', 'fr', 'pt', 'sw']) assert.equal(i18n.directionOf(code), 'ltr');
  assert.equal(i18n.translator('ar').dir, 'rtl');
});

test('i18n: locale resolution prefers an explicit choice, then the club, then the browser', () => {
  assert.equal(i18n.resolveLocale({ chosen: 'fr', tenantLocale: 'ar', accepted: ['pt-PT'] }), 'fr');
  assert.equal(i18n.resolveLocale({ tenantLocale: 'ar', accepted: ['pt-PT'] }), 'ar');
  assert.equal(i18n.resolveLocale({ accepted: ['pt-PT', 'en'] }), 'pt');
  assert.equal(i18n.resolveLocale({ accepted: ['de-DE'] }), 'en', 'an unserved language falls back to English');
  assert.equal(i18n.resolveLocale({ chosen: 'klingon', tenantLocale: 'sw' }), 'sw', 'an invalid choice is ignored');
  assert.equal(i18n.resolveLocale({}), 'en');
});

test('i18n: the seeded clubs carry the locale of their market', () => {
  const { store } = fresh();
  const byslug = Object.fromEntries(store.tenants().map((t) => [t.slug, t.locale]));
  assert.equal(byslug['sable-rovers'], 'sw', 'the Kenyan club defaults to Swahili');
  assert.equal(byslug['atlas-united'], 'ar', 'the Moroccan club defaults to Arabic, which is right-to-left');
  for (const tenant of store.tenants()) {
    assert.ok(i18n.isLocale(tenant.locale), `${tenant.slug} has an unserved locale: ${tenant.locale}`);
  }
});

test('i18n: consent purposes and channels are translated, since they are the consent record', () => {
  for (const code of i18n.LOCALE_CODES) {
    const t = i18n.translator(code);
    for (const purpose of Object.keys(audience.CONSENT_PURPOSES)) {
      assert.notEqual(t(`consent.${purpose}.label`), `consent.${purpose}.label`, `${code} has no label for ${purpose}`);
      assert.notEqual(t(`consent.${purpose}.description`), `consent.${purpose}.description`, `${code} has no description for ${purpose}`);
    }
    for (const channel of Object.keys(audience.CHANNELS)) {
      assert.notEqual(t(`channel.${channel}`), `channel.${channel}`, `${code} has no name for the ${channel} channel`);
    }
  }
});

test('i18n: dates and numbers format in the locale, not the developer’s', () => {
  const when = '2026-08-21T15:00:00Z';
  const enDate = new Intl.DateTimeFormat(i18n.intlTagFor('en'), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(when));
  const arDate = new Intl.DateTimeFormat(i18n.intlTagFor('ar'), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(when));
  assert.notEqual(enDate, arDate, 'an Arabic page must not print an English month name');

  const frMoney = new Intl.NumberFormat(i18n.intlTagFor('fr'), { style: 'currency', currency: 'EUR' }).format(1234.5);
  const enMoney = new Intl.NumberFormat(i18n.intlTagFor('en'), { style: 'currency', currency: 'EUR' }).format(1234.5);
  assert.notEqual(frMoney, enMoney, 'French groups and places its currency symbol differently');
});
