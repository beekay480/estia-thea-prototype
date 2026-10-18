// ClearMark accounts, invites, credit ledger, billing and analytics.
// In the product this is Django + Postgres + Stripe + Brevo. In the demo it is one
// state object kept in the browser, with the same rules: everything hangs off an
// email address, every credit movement is a ledger row, Stripe is the source of
// truth for money and webhooks are processed idempotently by event id.

const KEY = 'clearmark.demo.v1';
const DAY = 86400000;

export const ADMIN_EMAIL = 'admin@clearmark.demo';

// Illustrative pricing: to be set before launch. Unit = one screening run.
export const PRODUCTS = {
  'pack-5': { kind: 'pack', label: 'Starter pack', runs: 5, price: 149, blurb: 'One naming project' },
  'pack-20': { kind: 'pack', label: 'Project pack', runs: 20, price: 490, blurb: 'A full rebrand shortlist' },
  'plan-studio': { kind: 'plan', label: 'Studio plan', runs: 15, price: 290, interval: 'month', blurb: 'In-house brand teams' },
  'plan-agency': { kind: 'plan', label: 'Agency plan', runs: 50, price: 790, interval: 'month', blurb: 'Naming and branding agencies' },
};
export const RUN_COST_ESTIMATE = 1.4; // crawl + company registers + model, € per run (illustrative)

let state;
const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn(state));

function read() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: state lives for the session */ }
  emit();
}
export function get() { return state; }
export function reset() { state = seed(); save(); }
export function init() { state = read() || seed(); if (!read()) save(); return state; }

const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
export const orgOf = (email) => (email.split('@')[1] || 'unknown').toLowerCase();
export const now = () => Date.now();

// ---------------------------------------------------------------- events, outbox

export function track(type, email, data = {}, at = now()) {
  state.events.push({ id: uid('ev'), type, email, org: email ? orgOf(email) : null, at, data });
}
function send(to, template, subject, body, extra = {}) {
  state.outbox.unshift({ id: uid('msg'), to, template, subject, body, at: now(), via: 'Brevo (simulated)', ...extra });
}

// ---------------------------------------------------------------- settings

export function settings() { return state.settings; }
export function updateSettings(patch) { Object.assign(state.settings, patch); save(); }

// ---------------------------------------------------------------- sign-in by link

export function requestSignIn(rawEmail) {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  const user = state.users[email];
  const invite = pendingInvite(email);
  if (!user && !invite) return { ok: false, error: 'ClearMark is invite-only. There is no invite for this address yet.' };
  if (user?.status === 'suspended') return { ok: false, error: 'Access for this address is suspended. Contact the ClearMark team.' };
  const token = uid('link');
  state.tokens[token] = { email, exp: now() + 15 * 60000 };
  send(email, 'sign-in', 'Your ClearMark sign-in link', `Use this link to sign in. It works once and expires in 15 minutes.`, { token });
  save();
  return { ok: true, token };
}

export function completeSignIn(token) {
  const t = state.tokens[token];
  if (!t || t.exp < now()) return { ok: false, error: 'This sign-in link has expired or was already used.' };
  delete state.tokens[token];
  const { email } = t;
  let user = state.users[email];
  if (!user) {
    const invite = pendingInvite(email);
    if (!invite) return { ok: false, error: 'The invite for this address is no longer valid.' };
    invite.status = 'accepted'; invite.acceptedAt = now();
    user = state.users[email] = { email, org: orgOf(email), role: 'member', status: 'active', createdAt: now(), invitedBy: invite.sentBy, inviteId: invite.id, trialEndsAt: now() + invite.days * DAY };
    addLedger(email, invite.runs, 'trial', 'trial', invite.sentBy, `Trial from invite ${invite.id}: ${invite.runs} runs, ${invite.days} days`);
    track('invite_accepted', email, { inviteId: invite.id, sentBy: invite.sentBy });
    track('signup', email);
  }
  state.session = { email };
  track('signin', email);
  expireTrial(email);
  save();
  return { ok: true, user };
}
export function quickSignIn(email) { const r = requestSignIn(email); return r.ok ? completeSignIn(r.token) : r; }
export function signOut() { state.session = null; save(); }
export function currentUser() { return state.session ? state.users[state.session.email] : null; }

// ---------------------------------------------------------------- invites

export function pendingInvite(email) {
  return state.invites.find((i) => i.email === email && i.status === 'sent' && i.expiresAt > now());
}
export function createInvite({ email, runs, days, expiryDays }, by) {
  email = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  if (state.users[email]) return { ok: false, error: 'This address already has an account. Add credits instead.' };
  state.invites.filter((i) => i.email === email && i.status === 'sent').forEach((i) => { i.status = 'replaced'; });
  const inv = { id: uid('inv'), email, runs: Number(runs), days: Number(days), sentBy: by, at: now(), expiresAt: now() + Number(expiryDays) * DAY, status: 'sent' };
  state.invites.unshift(inv);
  send(email, 'invite', 'You are invited to ClearMark', `${by} invited you to screen brand names with ClearMark. Your trial: ${inv.runs} screening runs over ${inv.days} days. No card needed.`);
  track('invite_sent', email, { sentBy: by, runs: inv.runs, days: inv.days });
  save();
  return { ok: true, invite: inv };
}
export function revokeInvite(id, by) {
  const inv = state.invites.find((i) => i.id === id);
  if (inv && inv.status === 'sent') { inv.status = 'revoked'; inv.revokedBy = by; track('invite_revoked', inv.email, { by }); save(); }
}

// ---------------------------------------------------------------- credit ledger

function addLedger(email, delta, kind, bucket, by, reason, ref = null) {
  state.ledger.unshift({ id: uid('led'), email, delta, kind, bucket, by, reason, ref, at: now() });
}
export function ledgerFor(email) { return state.ledger.filter((l) => l.email === email); }

export function balance(email) {
  const b = { trial: 0, plan: 0, pack: 0, grant: 0 };
  for (const l of state.ledger) if (l.email === email) b[l.bucket] = (b[l.bucket] || 0) + l.delta;
  return { ...b, total: b.trial + b.plan + b.pack + b.grant };
}

export function grantCredits(email, runs, by, reason) {
  email = email.trim().toLowerCase();
  const n = Number(runs);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !Number.isInteger(n) || n === 0) return { ok: false, error: 'Enter an email address and a whole number of runs.' };
  if (n < 0 && balance(email).grant + n < 0) return { ok: false, error: 'Cannot remove more admin-granted credits than the address holds.' };
  addLedger(email, n, n > 0 ? 'admin grant' : 'admin removal', 'grant', by, reason || 'No reason given');
  if (n > 0) send(email, 'credits-added', 'Credits added to your ClearMark account', `${n} screening runs were added to ${email}.${state.users[email] ? '' : ' They will be waiting when you first sign in.'}`);
  track('credits_granted', email, { runs: n, by });
  save();
  return { ok: true };
}

function expireTrial(email) {
  const u = state.users[email];
  const b = balance(email);
  if (u?.trialEndsAt && u.trialEndsAt < now() && b.trial > 0) addLedger(email, -b.trial, 'trial expired', 'trial', 'system', 'Trial period ended');
}
export function extendTrial(email, days, by) {
  const u = state.users[email];
  if (!u) return;
  u.trialEndsAt = Math.max(u.trialEndsAt || now(), now()) + Number(days) * DAY;
  track('trial_extended', email, { days, by });
  save();
}

// ---------------------------------------------------------------- screening entitlement

export function canScreen(email) {
  const u = state.users[email];
  if (!u) return { ok: false, reason: 'Not signed in.' };
  if (u.status === 'suspended') return { ok: false, reason: 'Access is suspended.' };
  const sub = state.subscriptions[email];
  if (sub?.status === 'read_only') return { ok: false, reason: 'Your subscription is unpaid, so the account is read-only. The register and past reports stay open; update payment in the Stripe portal to screen again.' };
  expireTrial(email);
  const limit = state.settings.orgWeeklyLimit[u.org];
  if (limit) {
    const used = state.events.filter((e) => e.type === 'screening_run' && e.org === u.org && e.at > now() - 7 * DAY).length;
    if (used >= limit) return { ok: false, reason: `Your organisation has reached its limit of ${limit} screening runs this week.` };
  }
  if (balance(email).total <= 0) return { ok: false, reason: 'No screening runs left. Buy a pack or a plan to keep screening; past reports stay open.', topUp: true };
  return { ok: true };
}

// Credits are reserved when a run starts and consumed when it completes.
export function reserve(email, runId) {
  const b = balance(email);
  const u = state.users[email];
  const order = ['trial', 'plan', 'pack', 'grant'].filter((k) => !(k === 'trial' && u?.trialEndsAt < now()));
  const bucket = order.find((k) => b[k] > 0);
  if (!bucket) return null;
  addLedger(email, -1, 'reserve', bucket, email, `Reserved for run ${runId}`, runId);
  save();
  return bucket;
}
export function consume(email, runId, report) {
  addLedger(email, 0, 'consume', state.ledger.find((l) => l.ref === runId && l.kind === 'reserve')?.bucket || 'grant', email, `Run ${runId} completed`, runId);
  state.reports.unshift(report);
  const verdicts = report.candidates.map((c) => c.verdict.label);
  track('screening_run', email, { reportId: report.id, markets: report.input.markets, classes: report.input.classes, sector: report.input.sector, names: report.input.names.length, verdicts, cost: report.cost, phase: report.phase });
  send(email, 'report-ready', `Your ClearMark report ${report.id} is ready`, `${report.input.names.join(', ')}: ${verdicts.join(', ')}.`);
  const left = balance(email).total;
  if (left > 0 && left <= 2) send(email, 'credits-low', 'ClearMark: screening runs running low', `You have ${left} screening run(s) left.`);
  save();
}
export function release(email, runId, why) {
  const r = state.ledger.find((l) => l.ref === runId && l.kind === 'reserve');
  if (r) addLedger(email, 1, 'release', r.bucket, 'system', `Run ${runId} failed on our side: ${why}`, runId);
  save();
}

// ---------------------------------------------------------------- Stripe (simulated)

export function checkout(email, productId) {
  const p = PRODUCTS[productId];
  const evt = {
    id: `evt_${Math.random().toString(36).slice(2, 16)}`,
    type: p.kind === 'pack' ? 'checkout.session.completed' : 'invoice.paid',
    signatureVerified: true,
    data: { email, productId, amount: p.price, currency: 'eur', mode: p.kind === 'pack' ? 'payment' : 'subscription' },
    createdAt: now(),
  };
  return processWebhook(evt);
}

// Signature-verified and idempotent by event id: a retried event cannot grant twice.
export function processWebhook(evt) {
  const log = { id: evt.id, type: evt.type, at: now(), outcome: '' };
  if (!evt.signatureVerified) { log.outcome = 'rejected: bad signature'; state.webhooks.unshift(log); save(); return { ok: false, log }; }
  if (state.processedEvents.includes(evt.id)) { log.outcome = 'duplicate, ignored (already processed)'; state.webhooks.unshift(log); save(); return { ok: true, duplicate: true, log }; }
  state.processedEvents.push(evt.id);
  const { email, productId, amount } = evt.data;
  const p = PRODUCTS[productId];
  if (p.kind === 'pack') {
    addLedger(email, p.runs, 'purchase', 'pack', 'stripe', `${p.label}: ${p.runs} runs, no expiry`, evt.id);
  } else {
    const leftover = balance(email).plan;
    if (leftover > 0) addLedger(email, -leftover, 'period reset', 'plan', 'system', 'Unused plan allowance reset at the start of the period', evt.id);
    addLedger(email, p.runs, 'plan allowance', 'plan', 'stripe', `${p.label}: ${p.runs} runs this period`, evt.id);
    state.subscriptions[email] = { productId, status: 'active', periodEnd: now() + 30 * DAY, stripeSubscription: `sub_${evt.id.slice(4, 14)}`, stripeCustomer: `cus_${email.length}${evt.id.slice(6, 12)}` };
  }
  track('purchase', email, { productId, amount, eventId: evt.id });
  log.outcome = `credited ${p.runs} runs to ${email}`;
  log.event = evt;
  state.webhooks.unshift(log);
  save();
  return { ok: true, log };
}
export function replayWebhook(id) {
  const w = state.webhooks.find((x) => x.id === id && x.event);
  return w ? processWebhook(w.event) : null;
}
export function renewPlan(email) {
  const sub = state.subscriptions[email];
  if (!sub) return;
  return processWebhook({ id: `evt_${Math.random().toString(36).slice(2, 16)}`, type: 'invoice.paid', signatureVerified: true, data: { email, productId: sub.productId, amount: PRODUCTS[sub.productId].price }, createdAt: now() });
}
export function paymentFailed(email) {
  const sub = state.subscriptions[email];
  if (!sub) return;
  sub.status = sub.status === 'active' ? 'past_due' : 'read_only';
  state.webhooks.unshift({ id: `evt_${Math.random().toString(36).slice(2, 16)}`, type: sub.status === 'past_due' ? 'invoice.payment_failed' : 'customer.subscription.updated (unpaid)', at: now(), outcome: `subscription ${sub.status}` });
  save();
}
export function paymentRecovered(email) {
  const sub = state.subscriptions[email];
  if (sub) { sub.status = 'active'; state.webhooks.unshift({ id: `evt_${Math.random().toString(36).slice(2, 16)}`, type: 'invoice.paid', at: now(), outcome: 'subscription active again' }); save(); }
}

// ---------------------------------------------------------------- users and orgs (admin)

export function setUserStatus(email, status, by) { const u = state.users[email]; if (u) { u.status = status; track(`user_${status}`, email, { by }); save(); } }
export function setOrgLimit(org, limit) {
  if (limit) state.settings.orgWeeklyLimit[org] = Number(limit); else delete state.settings.orgWeeklyLimit[org];
  save();
}
export function trackAndSave(type, email, data) { track(type, email, data); save(); }

// ---------------------------------------------------------------- saved work

export function saveSearch(email, name, query) { state.searches.unshift({ id: uid('srch'), email, name, query, at: now() }); save(); }
export function deleteSearch(id) { state.searches = state.searches.filter((s) => s.id !== id); save(); }
export function addToShortlist(email, list, markId) {
  const key = `${email}::${list}`;
  state.shortlists[key] ||= [];
  if (!state.shortlists[key].includes(markId)) state.shortlists[key].push(markId);
  save();
}
export function removeFromShortlist(email, list, markId) {
  const key = `${email}::${list}`;
  state.shortlists[key] = (state.shortlists[key] || []).filter((x) => x !== markId);
  save();
}
export function shortlistsFor(email) {
  return Object.entries(state.shortlists).filter(([k]) => k.startsWith(`${email}::`)).map(([k, v]) => ({ name: k.split('::')[1], marks: v }));
}

// ---------------------------------------------------------------- analytics

export function analytics() {
  const ev = state.events;
  const by = (t) => ev.filter((e) => e.type === t);
  const invites = by('invite_sent'), accepted = by('invite_accepted'), runs = by('screening_run');
  const signups = by('signup');
  const firstRun = {};
  runs.forEach((r) => { if (!firstRun[r.email] || r.at < firstRun[r.email]) firstRun[r.email] = r.at; });
  const ttf = signups.filter((s) => firstRun[s.email]).map((s) => (firstRun[s.email] - s.at) / 3600000);
  const withinWeek = signups.filter((s) => firstRun[s.email] && firstRun[s.email] - s.at <= 7 * DAY).length;
  const activeEmails = new Set(runs.map((r) => r.email));
  const weeks = {};
  runs.forEach((r) => { const w = Math.floor((now() - r.at) / (7 * DAY)); weeks[w] = (weeks[w] || 0) + 1; });
  const orgs = new Set(runs.map((r) => r.org));
  const repeat = [...activeEmails].filter((e) => runs.filter((r) => r.email === e).length >= 2).length;
  const count = (arr) => arr.reduce((m, k) => { m[k] = (m[k] || 0) + 1; return m; }, {});
  const markets = count(runs.flatMap((r) => r.data.markets || []));
  const classes = count(runs.flatMap((r) => r.data.classes || []));
  const sectors = count(runs.map((r) => r.data.sector).filter(Boolean));
  const verdicts = count(runs.flatMap((r) => r.data.verdicts || []));
  const purchases = by('purchase');
  const payers = new Set(purchases.map((p) => p.email));
  const trialUsers = new Set(accepted.map((a) => a.email));
  const converted = [...trialUsers].filter((e) => payers.has(e)).length;
  const revenue = purchases.reduce((s, p) => s + (p.data.amount || 0), 0);
  const cost = runs.reduce((s, r) => s + (r.data.cost || RUN_COST_ESTIMATE), 0);
  const bySender = {};
  invites.forEach((i) => { const s = i.data.sentBy || 'unknown'; bySender[s] ||= { sent: 0, accepted: 0 }; bySender[s].sent++; });
  accepted.forEach((a) => { const s = a.data.sentBy || 'unknown'; bySender[s] ||= { sent: 0, accepted: 0 }; bySender[s].accepted++; });
  const costByOrg = {};
  runs.forEach((r) => { costByOrg[r.org] ||= { runs: 0, cost: 0, revenue: 0 }; costByOrg[r.org].runs++; costByOrg[r.org].cost += r.data.cost || RUN_COST_ESTIMATE; });
  purchases.forEach((p) => { costByOrg[p.org] ||= { runs: 0, cost: 0, revenue: 0 }; costByOrg[p.org].revenue += p.data.amount || 0; });
  return {
    invites: invites.length, accepted: accepted.length, active: [...trialUsers].filter((e) => activeEmails.has(e)).length,
    medianHoursToFirst: median(ttf), shareWithinWeek: signups.length ? withinWeek / signups.length : 0,
    runs: runs.length, orgs: orgs.size, perOrgPerWeek: orgs.size ? runs.length / orgs.size / Math.max(1, Object.keys(weeks).length) : 0,
    repeatShare: activeEmails.size ? repeat / activeEmails.size : 0, weeks,
    markets, classes, sectors, verdicts,
    exports: by('report_exported').length, handoffs: by('handoff_sent').length,
    trialToPaid: trialUsers.size ? converted / trialUsers.size : 0, converted, trialUsers: trialUsers.size,
    revenue, cost, costPerRun: runs.length ? cost / runs.length : 0, bySender, costByOrg,
  };
}
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ---------------------------------------------------------------- seed

function seed() {
  const t = now();
  const s = {
    version: 1, session: null, users: {}, invites: [], ledger: [], events: [], outbox: [], reports: [], searches: [],
    shortlists: {}, subscriptions: {}, processedEvents: [], webhooks: [], tokens: {},
    settings: { phase: 3, liveRdap: false, staleDays: 0, orgWeeklyLimit: {} },
  };
  state = s;
  s.users[ADMIN_EMAIL] = { email: ADMIN_EMAIL, org: 'clearmark.demo', role: 'admin', status: 'active', createdAt: t - 60 * DAY };
  // Seeded demo history so the admin dashboards have something to show. Labelled as such in the UI.
  const orgs = [
    ['maya@stride-collective.demo', 50, 3, true], ['jon@highline.demo', 44, 2, false], ['ines@fernfield.demo', 38, 5, true],
    ['sam@northlight-agency.demo', 30, 9, true], ['lea@northlight-agency.demo', 29, 4, false], ['ola@dailyelement.demo', 21, 1, false],
    ['kai@gridline.demo', 14, 0, false], ['ruth@pebble-studio.demo', 9, 2, false],
  ];
  const sectors = ['apparel', 'cosmetics', 'software', 'supplements', 'accessories'];
  const verdictPool = ['Low', 'Low', 'Medium', 'High', 'Knock-out', 'Low', 'Medium', 'Not registrable'];
  let k = 0;
  for (const [email, ago, runs, paid] of orgs) {
    const sentAt = t - ago * DAY;
    s.invites.push({ id: uid('inv'), email, runs: 5, days: 14, sentBy: ADMIN_EMAIL, at: sentAt, expiresAt: sentAt + 14 * DAY, status: runs || paid ? 'accepted' : 'sent', acceptedAt: sentAt + 6 * 3600000 });
    track('invite_sent', email, { sentBy: ADMIN_EMAIL, runs: 5, days: 14 }, sentAt);
    if (!runs && !paid) continue;
    const joined = sentAt + (4 + (k % 3) * 9) * 3600000;
    s.users[email] = { email, org: orgOf(email), role: 'member', status: 'active', createdAt: joined, invitedBy: ADMIN_EMAIL, trialEndsAt: joined + 14 * DAY };
    track('invite_accepted', email, { sentBy: ADMIN_EMAIL }, joined);
    track('signup', email, {}, joined);
    s.ledger.push({ id: uid('led'), email, delta: 5, kind: 'trial', bucket: 'trial', by: ADMIN_EMAIL, reason: 'Seeded trial', at: joined });
    for (let i = 0; i < runs; i++) {
      const at = joined + (1 + i * 3 + (k % 2)) * DAY * 0.8;
      const sector = sectors[(k + i) % sectors.length];
      const v = [verdictPool[(k + i) % verdictPool.length], verdictPool[(k + i * 3 + 1) % verdictPool.length]];
      track('screening_run', email, { reportId: `RPT-SEED${k}${i}`, markets: i % 2 ? ['EU', 'US'] : ['EU', 'UK'], classes: sector === 'software' ? [9, 42] : sector === 'cosmetics' ? [3] : [25, 18], sector, names: 2, verdicts: v, cost: 1.2 + ((k + i) % 4) * 0.15, phase: 3 }, at);
      if (i % 3 === 0) track('report_exported', email, {}, at + 3600000);
      if (i % 4 === 1) track('handoff_sent', email, {}, at + 7200000);
    }
    s.ledger.push({ id: uid('led'), email, delta: -Math.min(runs, 5), kind: 'seeded usage', bucket: 'trial', by: 'system', reason: 'Seeded usage', at: joined + DAY });
    if (paid) {
      const pid = k % 2 ? 'plan-studio' : 'pack-20';
      const p = PRODUCTS[pid];
      track('purchase', email, { productId: pid, amount: p.price, eventId: `evt_seed${k}` }, joined + 10 * DAY);
      s.processedEvents.push(`evt_seed${k}`);
      s.ledger.push({ id: uid('led'), email, delta: p.runs - Math.max(0, runs - 5), kind: 'purchase', bucket: p.kind === 'pack' ? 'pack' : 'plan', by: 'stripe', reason: `${p.label} (seeded)`, at: joined + 10 * DAY });
      if (p.kind === 'plan') s.subscriptions[email] = { productId: pid, status: 'active', periodEnd: t + 12 * DAY, stripeSubscription: `sub_seed${k}`, stripeCustomer: `cus_seed${k}` };
    }
    k++;
  }
  // A demo trial user ready to sign in, and credits waiting on an address that has not signed up.
  s.invites.unshift({ id: uid('inv'), email: 'brand@demo-agency.example', runs: 5, days: 14, sentBy: ADMIN_EMAIL, at: t - 3600000, expiresAt: t + 14 * DAY, status: 'sent' });
  track('invite_sent', 'brand@demo-agency.example', { sentBy: ADMIN_EMAIL, runs: 5, days: 14 }, t - 3600000);
  s.ledger.unshift({ id: uid('led'), email: 'founder@newco.example', delta: 3, kind: 'admin grant', bucket: 'grant', by: ADMIN_EMAIL, reason: 'Intro from partner; waiting on the address', at: t - 2 * 3600000 });
  s.ledger.push({ id: uid('led'), email: ADMIN_EMAIL, delta: 100, kind: 'admin grant', bucket: 'grant', by: 'system', reason: 'Internal demo allowance', at: t - 60 * DAY });
  s.ledger.sort((a, b) => b.at - a.at);
  s.events.sort((a, b) => a.at - b.at);
  return s;
}
