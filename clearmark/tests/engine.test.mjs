// Regression suite. The trust rules (spec section 5) are encoded here: a change
// that breaks one is a defect, not a trade-off. Run with `npm test` in clearmark/.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/data.js';
import * as E from '../js/engine.js';
import * as S from '../js/store.js';

const NOW = Date.parse('2026-10-18T12:00:00Z');
const ctx = (phase = 3, extra = {}) => ({
  register: D.REGISTER, owners: D.OWNERS, web: D.WEB_INDEX, snapshots: D.sourceSnapshots(NOW), phase, now: NOW,
  availability: async (n) => E.simulatedAvailability(n, D.WEB_INDEX), ...extra,
});
const screen = (names, { sector = 'apparel', markets = ['EU', 'US'], phase = 3, classes, goods, ...extra } = {}) =>
  E.runScreening({ company: 'Test Co', sector, goods: goods ?? D.SECTORS[sector].goods, classes: classes ?? D.SECTORS[sector].classes, markets, names }, ctx(phase, extra));
const region = (c, m) => c.regions.find((r) => r.market === m);

// ---------------------------------------------------------------- trust rules

test('R1: every signal carries source, matched record, strategy, score and a deep link', async () => {
  const r = await screen(['Velora', 'Black Wolf', 'Solix'], { markets: ['EU', 'US', 'UK'] });
  const hits = r.candidates.flatMap((c) => c.regions.flatMap((g) => g.hits));
  assert.ok(hits.length > 5);
  for (const h of hits) {
    assert.ok(h.mark.id && D.REGISTER.some((m) => m.id === h.mark.id), 'matched record exists');
    assert.ok(h.provenance.connector && h.provenance.record === h.mark.id, 'source');
    assert.ok(typeof h.sign.strategy === 'string' && h.sign.strategy.length, 'strategy');
    assert.ok(Number.isFinite(h.sign.adjusted) && Number.isFinite(h.goods.score) && Number.isFinite(h.strength.score), 'scores');
  }
  for (const c of r.candidates) for (const w of c.web.hits) assert.ok(w.hit.url && w.hit.snapshot, 'web hit carries URL and snapshot');
});

test('R2: absence is stated, with sources and date, never filled', async () => {
  const r = await screen(['Quindle']);
  for (const g of r.candidates[0].regions) {
    assert.equal(g.hits.length, 0);
    assert.match(g.absence, /^No matches in (EUIPO|USPTO)/);
    assert.match(g.absence, /as of 2026-10-18/);
  }
});

test('R3: narrative is badged deterministic and only restates sourced records', async () => {
  const r = await screen(['Velora']);
  const c = r.candidates[0];
  assert.equal(c.narrative.source, 'deterministic');
  const top = region(c, 'EU').hits[0];
  assert.ok(c.narrative.text.includes(top.mark.id), 'narrative cites the record id');
});

test('R4: confidence is measured coverage; a Madrid-only market never reaches full confidence', async () => {
  const r = await screen(['Velora'], { markets: ['EU', 'UK'] });
  const c = r.candidates[0];
  assert.ok(region(c, 'UK').coverage.register < 1);
  assert.ok(region(c, 'UK').confidence < region(c, 'EU').confidence);
  assert.ok(region(c, 'UK').coverage.notes.some((n) => /national office are outside our data/.test(n)));
  const p2 = await screen(['Velora'], { markets: ['UK'], phase: 2 });
  assert.equal(region(p2.candidates[0], 'UK').coverage.register, 0, 'no register connected for UK in phase 2');
});

test('R4: a check that fails lowers confidence and says so', async () => {
  const ok = await screen(['Quindle']);
  const failed = await screen(['Quindle'], { availability: async () => { throw new Error('timeout'); } });
  assert.ok(failed.candidates[0].confidence < ok.candidates[0].confidence);
  assert.ok(failed.candidates[0].channelsFailed.length > 0);
  assert.ok(failed.audit.some((a) => /provider failed/.test(a.detail)));
});

test('R5: every query is audit-logged', async () => {
  const r = await screen(['Velora', 'Quindle']);
  const steps = new Set(r.audit.map((a) => a.step));
  for (const s of ['input', 'crawl', 'availability', 'candidate generation', 'registry scoring', 'absolute grounds', 'linguistic screen', 'report']) assert.ok(steps.has(s), s);
});

test('R7: stale data lowers confidence', async () => {
  const fresh = await screen(['Velora']);
  const stale = await E.runScreening({ company: 'T', sector: 'apparel', goods: '', classes: [25], markets: ['EU', 'US'], names: ['Velora'] },
    ctx(3, { snapshots: D.sourceSnapshots(NOW, 20) }));
  assert.ok(stale.candidates[0].confidence < fresh.candidates[0].confidence);
  assert.ok(region(stale.candidates[0], 'EU').coverage.notes.some((n) => /Stale data/.test(n)));
});

test('R9 (phase 1): no register checked, web presence rating rather than a trademark verdict', async () => {
  const r = await screen(['Velora'], { phase: 1, markets: ['EU', 'UK'] });
  const c = r.candidates[0];
  assert.equal(c.verdict.kind, 'web');
  assert.equal(c.regions.length, 0);
  assert.ok(!E.TIERS.includes(c.verdict.label));
  assert.equal(c.verdict.label, 'Strong prior use');
  assert.ok(!r.audit.some((a) => a.step === 'registry scoring'));
});

test('R9: unregistered web use never produces a verdict alone', async () => {
  // Strong web and company-register use of BLACK WOLF in ZA, but no ZA register right that matches.
  const r = await screen(['Black Wolf'], { markets: ['ZA'] });
  const c = r.candidates[0];
  assert.equal(c.web.perMarket[0].rating, 'Strong prior use');
  assert.equal(region(c, 'ZA').hits.filter((h) => h.mark.mark === 'LOUP NOIR').length, 0);
  assert.equal(c.verdict.label, 'Low');
});

// ---------------------------------------------------------------- the five tiers

test('Knock-out: near-identical sign, live right, same class', async () => {
  const c = (await screen(['Velora'])).candidates[0];
  assert.equal(c.verdict.label, 'Knock-out');
  assert.equal(region(c, 'EU').hits[0].mark.mark, 'VELORA');
});

test('a family boost raises but never creates a knock-out', async () => {
  const c = (await screen(['Veloria', 'Nordvia'])).candidates;
  assert.equal(c[0].verdict.label, 'High');
  assert.equal(c[1].verdict.label, 'High');
  assert.ok(region(c[1], 'EU').hits.some((h) => h.sign.family?.root === 'NORDV'));
});

test('Low: a clean name stays clean', async () => {
  assert.equal((await screen(['Quindle'])).candidates[0].verdict.label, 'Low');
});

test('three-legged test: a perfect string match in an unrelated class is not a problem', async () => {
  const c = (await screen(['Velora'], { sector: 'logistics', markets: ['EU'] })).candidates[0];
  assert.equal(c.verdict.label, 'Low');
  assert.ok(region(c, 'EU').setAside.some((s) => s.mark.mark === 'VELORA'));
});

test('Not registrable: zinc is fine for shoes and hopeless for supplements, with case numbers', async () => {
  const supp = E.absoluteGrounds('Zinc', [5], D.REGISTER)[0];
  assert.ok(supp.fails);
  assert.ok(supp.evidence[0].refused.length >= 2 && supp.evidence[0].refused.every((x) => x.case));
  assert.equal(E.absoluteGrounds('Zinc', [25], D.REGISTER)[0].fails, false);
  assert.equal((await screen(['Zinc'], { sector: 'supplements' })).candidates[0].verdict.label, 'Not registrable');
  assert.ok(E.absoluteGrounds('Premium', [25], D.REGISTER)[0].fails, 'laudatory');
  assert.ok(E.absoluteGrounds('Olympic Run', [25], D.REGISTER)[0].fails, 'protected term');
});

test('coexistence moderates a well-populated band, with the reason shown', async () => {
  const c = (await screen(['Solix'], { sector: 'software', markets: ['EU'] })).candidates[0];
  const h = region(c, 'EU').hits[0];
  assert.equal(h.tier, 'Medium');
  assert.ok(h.reasons.some((x) => /^Moderated High → Medium/.test(x)));
  assert.ok(h.coexist.count >= E.WEIGHTS.coexistMin);
});

test('enforcement can raise a verdict by one tier, never create one', () => {
  const owner = D.OWNERS.find((o) => o.id === 'O-001');
  assert.ok(E.enforcementSentence(owner).active);
  assert.match(E.enforcementSentence(owner).text, /Filed 43 oppositions in 3 years across 6 classes, concluded 31/);
  assert.match(E.enforcementSentence(D.OWNERS.find((o) => !o.enforcement)).text, /absence of data, not a low-risk signal/);
});

test('crowding: similarity in a crowded prefix means less, raw and adjusted both shown', async () => {
  const c = (await screen(['Lumoria'], { sector: 'cosmetics', markets: ['EU'] })).candidates[0];
  const h = region(c, 'EU').hits[0];
  assert.ok(h.sign.crowd.count >= 10);
  assert.ok(h.sign.adjusted < h.sign.raw);
});

test('expired and refused marks never produce a conflict', async () => {
  const r = await screen(['Quendal'], { sector: 'education', classes: [16, 41], markets: ['EU'] });
  assert.ok(!region(r.candidates[0], 'EU').hits.some((h) => h.mark.mark === 'QUENDAL'));
});

// ---------------------------------------------------------------- matching strategies

test('sign similarity strategies', () => {
  assert.equal(E.signSimilarity('Velora Shop', 'VELORA').strategy, 'exact', 'descriptive tails stripped');
  assert.ok(E.signSimilarity('Quickstep', 'KWIKSTEP').score >= 0.9, 'phonetic');
  assert.match(E.signSimilarity('Black Wolf', 'LOUP NOIR').strategy, /^conceptual/);
  assert.ok(E.signSimilarity('Lumora', 'LUMORA SKIN').score >= 0.9, 'dominant element');
  assert.ok(E.signSimilarity('Quindle', 'VELORA').score < 0.4);
  assert.equal(E.phoneticKey('Kwikstep', 'en'), E.phoneticKey('Quickstep', 'en'));
});

test('goods overlap compares wording, not just class numbers', () => {
  const nike = { classes: [25], goods: { 25: 'Athletic footwear' } };
  assert.equal(E.goodsOverlap([25], 'Trainers', nike).score, 1);
  assert.equal(E.goodsOverlap([25], 'Knitwear', nike).score, E.WEIGHTS.sameClass);
  assert.ok(E.goodsOverlap([35], 'Retail of sneakers', nike).score >= E.WEIGHTS.coordinated, 'class 35 retail meets class 25');
  assert.ok(E.goodsOverlap([39], 'Logistics', nike).score < E.WEIGHTS.collapse);
});

test('linguistic screen: severe hits go to native-speaker review before blocking', () => {
  const l = E.linguisticScreen('Mist Cosmetics', ['EU']);
  const f = l.findings.find((x) => x.term === 'MIST');
  assert.equal(f.lang, 'de');
  assert.ok(f.id && f.sense, 'names a language, a word sense and a lexicon hit');
  assert.match(f.status, /native-speaker review/);
  assert.equal(E.linguisticScreen('Mist Cosmetics', ['US']).findings.length, 0, 'only the target-market languages');
});

// ---------------------------------------------------------------- credits and payment

test('credits wait on an address, trials land on sign-in, runs reserve and release', () => {
  S.reset();
  const admin = S.ADMIN_EMAIL;
  assert.equal(S.requestSignIn('nobody@x.example').ok, false, 'invite-only');
  assert.ok(S.grantCredits('new@brand.example', 3, admin, 'pre-signup').ok);
  assert.ok(S.createInvite({ email: 'new@brand.example', runs: 5, days: 14, expiryDays: 7 }, admin).ok);
  const link = S.requestSignIn('new@brand.example');
  assert.ok(S.completeSignIn(link.token).ok);
  assert.equal(S.completeSignIn(link.token).ok, false, 'a link works once');
  assert.deepEqual([S.balance('new@brand.example').trial, S.balance('new@brand.example').grant], [5, 3]);
  const b = S.reserve('new@brand.example', 'run_1');
  assert.equal(b, 'trial', 'trial credits are spent first');
  S.release('new@brand.example', 'run_1', 'test failure');
  assert.equal(S.balance('new@brand.example').total, 8, 'a failed run releases its reservation');
});

test('Stripe webhooks are idempotent by event id', () => {
  S.reset();
  S.quickSignIn(S.ADMIN_EMAIL);
  const before = S.balance(S.ADMIN_EMAIL).total;
  const r = S.checkout(S.ADMIN_EMAIL, 'pack-5');
  assert.equal(S.balance(S.ADMIN_EMAIL).total, before + 5);
  const again = S.replayWebhook(r.log.id);
  assert.ok(again.duplicate);
  assert.equal(S.balance(S.ADMIN_EMAIL).total, before + 5, 'a retried event cannot grant a second pack');
});

test('unpaid subscription drops to read-only: screening stops', () => {
  S.reset();
  S.quickSignIn(S.ADMIN_EMAIL);
  S.checkout(S.ADMIN_EMAIL, 'plan-studio');
  assert.ok(S.canScreen(S.ADMIN_EMAIL).ok);
  S.paymentFailed(S.ADMIN_EMAIL); S.paymentFailed(S.ADMIN_EMAIL);
  assert.equal(S.get().subscriptions[S.ADMIN_EMAIL].status, 'read_only');
  assert.equal(S.canScreen(S.ADMIN_EMAIL).ok, false);
});
