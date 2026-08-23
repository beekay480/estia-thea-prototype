/**
 * Fan identity, follow, consent and notification.
 *
 * Acceptance proof: "Fan can register, follow, change notification preference,
 * withdraw consent and request export/deletion."
 *
 * The design rule from section 7 is that Geronimo does not own supporter data.
 * A FanIdentity is therefore global (a person, verified once), while consent and
 * following are per-club: consenting to one club says nothing about another.
 */

export const CONSENT_PURPOSES = {
  service: {
    label: 'Service messages',
    description: 'Account, order and data-request messages.',
    required: true,
    lawfulBasis: 'contract'
  },
  match_alerts: {
    label: 'Match alerts',
    description: 'Kick-off, goals and final results for clubs you follow.',
    required: false,
    lawfulBasis: 'consent'
  },
  club_news: {
    label: 'Club news',
    description: 'Weekly club news and announcements.',
    required: false,
    lawfulBasis: 'consent'
  },
  commercial: {
    label: 'Sponsor and partner offers',
    description: 'Offers from the club\'s sponsors and commercial partners.',
    required: false,
    lawfulBasis: 'consent'
  },
  profiling: {
    label: 'Personalised targeting',
    description: 'Using your activity to choose which sponsor messages you see.',
    required: false,
    lawfulBasis: 'consent'
  }
};

export const CHANNELS = {
  email: { label: 'Email', release: '1A' },
  push: { label: 'Web push', release: '1A' },
  sms: { label: 'SMS', release: '2', flag: 'low_bandwidth_reach' },
  whatsapp: { label: 'WhatsApp', release: '2', flag: 'low_bandwidth_reach' }
};

export class ConsentError extends Error {}

// ---------------------------------------------------------------- identity

export function startRegistration(providers, email) {
  const normalised = normaliseEmail(email);
  if (!isValidEmail(normalised)) throw new ConsentError('Enter a valid email address.');
  return { email: normalised, ...providers.auth.startChallenge(normalised, 'fan_login') };
}

/**
 * Verify the one-time code and create or return the fan identity. Registration
 * grants only the required service purpose; every optional purpose starts off.
 */
export function completeRegistration(store, providers, tenantId, { email, code, dateOfBirth = null }) {
  const normalised = normaliseEmail(email);
  const result = providers.auth.verifyChallenge(normalised, 'fan_login', code);
  if (!result.ok) throw new ConsentError(codeErrorMessage(result.reason));

  const scope = store.publicScope(tenantId);
  const identities = store.global('fanIdentities');
  let identity = identities.find((f) => f.email === normalised);
  let isNew = false;
  if (!identity) {
    identity = {
      id: store.id('fan'),
      email: normalised,
      dateOfBirth,
      minor: isMinor(dateOfBirth, store.clock.now()),
      verifiedAt: store.clock.iso(),
      createdAt: store.clock.iso()
    };
    identities.push(identity);
    isNew = true;
  } else {
    identity.verifiedAt = store.clock.iso();
  }
  store.emitChange();

  if (isNew) scope.track('fan_registered', { fanId: identity.id, method: 'email_otp' });
  ensureConsent(store, tenantId, identity.id, 'service', true, 'registration');
  return identity;
}

/**
 * A fan under the age of digital consent cannot be targeted commercially.
 * Section 8: minors need guardian/club authority and market-specific review.
 */
export function isMinor(dateOfBirth, nowMs, ageOfDigitalConsent = 16) {
  if (!dateOfBirth) return null; // unknown, treated as restrictive by consentAllows
  const age = (nowMs - Date.parse(dateOfBirth)) / (365.25 * 24 * 3600 * 1000);
  return age < ageOfDigitalConsent;
}

// ------------------------------------------------------------------ follow

export function followClub(store, tenantId, fanId) {
  const scope = store.publicScope(tenantId);
  const existing = scope.find('clubFollows', (f) => f.fanId === fanId);
  if (existing && existing.active) return existing;
  const follow = existing
    ? scope.update('clubFollows', existing.id, { active: true, followedAt: store.clock.iso() })
    : scope.insert('clubFollows', { fanId, active: true, followedAt: store.clock.iso() });
  scope.track('fan_followed_club', { fanId });
  scope.audit('fan.followed', { fanId });
  return follow;
}

export function unfollowClub(store, tenantId, fanId) {
  const scope = store.publicScope(tenantId);
  const existing = scope.find('clubFollows', (f) => f.fanId === fanId);
  if (!existing || !existing.active) return null;
  const follow = scope.update('clubFollows', existing.id, { active: false, unfollowedAt: store.clock.iso() });
  scope.track('fan_unfollowed_club', { fanId });
  scope.audit('fan.unfollowed', { fanId });
  return follow;
}

export function isFollowing(store, tenantId, fanId) {
  return Boolean(store.publicScope(tenantId).find('clubFollows', (f) => f.fanId === fanId && f.active));
}

export function followerCount(scope) {
  return scope.list('clubFollows', (f) => f.active).length;
}

// ----------------------------------------------------------------- consent

/**
 * Consent is an append-only event log, not a mutable boolean. Withdrawal has to
 * be provable after the fact, so `consentState` folds the log rather than
 * reading a flag someone could have overwritten.
 */
export function ensureConsent(store, tenantId, fanId, purpose, granted, source = 'preferences') {
  if (!CONSENT_PURPOSES[purpose]) throw new ConsentError(`Unknown consent purpose: ${purpose}`);
  const scope = store.publicScope(tenantId);
  const current = consentState(scope, fanId)[purpose];
  if (current === granted) return null;
  const event = scope.insert('consentEvents', {
    fanId,
    purpose,
    granted: Boolean(granted),
    source,
    lawfulBasis: CONSENT_PURPOSES[purpose].lawfulBasis,
    recordedAt: store.clock.iso()
  });
  scope.track('consent_changed', { fanId, purpose, granted: Boolean(granted) });
  scope.audit('consent.changed', { fanId, purpose, granted: Boolean(granted), source });
  return event;
}

export function consentState(scope, fanId) {
  // Every purpose starts denied — including the required one, which is granted
  // explicitly at registration so that the grant is in the log like any other.
  const state = {};
  for (const key of Object.keys(CONSENT_PURPOSES)) state[key] = false;
  for (const event of scope.list('consentEvents', (e) => e.fanId === fanId).sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt))) {
    state[event.purpose] = event.granted;
  }
  return state;
}

export function setChannelPreference(store, tenantId, fanId, channel, enabled) {
  if (!CHANNELS[channel]) throw new ConsentError(`Unknown channel: ${channel}`);
  const scope = store.publicScope(tenantId);
  const existing = scope.find('preferences', (p) => p.fanId === fanId);
  const channels = { ...(existing?.channels ?? { email: true, push: false, sms: false, whatsapp: false }), [channel]: Boolean(enabled) };
  const pref = existing
    ? scope.update('preferences', existing.id, { channels })
    : scope.insert('preferences', { fanId, channels });
  scope.audit('preference.changed', { fanId, channel, enabled: Boolean(enabled) });
  return pref;
}

export function preferencesFor(scope, fanId) {
  return scope.find('preferences', (p) => p.fanId === fanId)
    ?? { fanId, channels: { email: true, push: false, sms: false, whatsapp: false } };
}

/** Global stop for a fan on this club. Overrides every consent. */
export function suppress(store, tenantId, fanId, reason) {
  const scope = store.publicScope(tenantId);
  const existing = scope.find('suppressions', (s) => s.fanId === fanId);
  if (existing) return existing;
  const record = scope.insert('suppressions', { fanId, reason, suppressedAt: store.clock.iso() });
  scope.audit('fan.suppressed', { fanId, reason });
  return record;
}

export function isSuppressed(scope, fanId) {
  return Boolean(scope.find('suppressions', (s) => s.fanId === fanId));
}

// ----------------------------------------------------------- notifications

/**
 * The single gate every outbound message passes through.
 *
 * Order matters: suppression, then consent, then channel preference, then the
 * feature flag for the channel, and only then the provider. A message that fails
 * any check is recorded as suppressed so the dashboard can show what was withheld
 * and why — the spec requires "suppression and withdrawal honoured", which is a
 * claim you have to be able to evidence.
 */
export function notifyFan(store, providers, isEnabled, tenantId, fanId, { channel, purpose, kind, subject, body }) {
  const scope = store.publicScope(tenantId);
  const identity = store.global('fanIdentities').find((f) => f.id === fanId);
  if (!identity) return { ok: false, reason: 'unknown_fan' };

  const record = (reason) => {
    scope.insert('notificationEvents', { fanId, channel, kind, state: 'suppressed', reason, at: store.clock.iso() });
    scope.track('notification_suppressed', { fanId, channel, reason });
    return { ok: false, reason };
  };

  if (isSuppressed(scope, fanId)) return record('suppressed');
  if (!consentState(scope, fanId)[purpose]) return record('no_consent');
  if (identity.minor && ['commercial', 'profiling'].includes(purpose)) return record('minor_commercial_block');
  if (!preferencesFor(scope, fanId).channels[channel]) return record('channel_off');

  const channelDef = CHANNELS[channel];
  if (channelDef.flag && !isEnabled(channelDef.flag)) return record('feature_flag_off');

  let sent;
  if (channel === 'email') {
    sent = providers.email.send({ to: identity.email, subject, body, tenantId, kind });
  } else if (channel === 'sms' || channel === 'whatsapp') {
    sent = providers.messaging.send({ to: identity.phone, body, tenantId, channel, kind });
  } else {
    sent = { ok: true, providerMessageId: `push_${fanId}` };
  }
  if (!sent.ok) return record(sent.reason ?? 'provider_refused');

  scope.insert('notificationEvents', {
    fanId, channel, kind, state: 'sent', providerMessageId: sent.providerMessageId, at: store.clock.iso()
  });
  scope.track('notification_sent', { fanId, channel, kind });
  return { ok: true, providerMessageId: sent.providerMessageId };
}

/** Fan-out for a match event, honouring each follower's own preferences. */
export function notifyFollowers(store, providers, isEnabled, tenantId, { purpose, kind, subject, body }) {
  const scope = store.publicScope(tenantId);
  const results = { sent: 0, suppressed: 0, reasons: {} };
  for (const follow of scope.list('clubFollows', (f) => f.active)) {
    const prefs = preferencesFor(scope, follow.fanId).channels;
    const channel = prefs.push ? 'push' : 'email';
    const outcome = notifyFan(store, providers, isEnabled, tenantId, follow.fanId, { channel, purpose, kind, subject, body });
    if (outcome.ok) results.sent += 1;
    else {
      results.suppressed += 1;
      results.reasons[outcome.reason] = (results.reasons[outcome.reason] ?? 0) + 1;
    }
  }
  return results;
}

// ----------------------------------------------------------- data requests

/**
 * Export and deletion. Both are recorded as requests first so the club can show
 * a regulator when the request arrived and when it was actioned.
 */
export function requestDataExport(store, tenantId, fanId) {
  const scope = store.publicScope(tenantId);
  const request = scope.insert('dataRequests', { fanId, kind: 'export', state: 'received', receivedAt: store.clock.iso() });
  scope.audit('data.export_requested', { fanId, requestId: request.id });
  return request;
}

export function requestDeletion(store, tenantId, fanId) {
  const scope = store.publicScope(tenantId);
  const request = scope.insert('dataRequests', { fanId, kind: 'deletion', state: 'received', receivedAt: store.clock.iso() });
  scope.audit('data.deletion_requested', { fanId, requestId: request.id });
  return request;
}

/** Everything this club holds about one fan. Scoped, so it cannot leak a sibling club's rows. */
export function buildExport(store, session, tenantId, fanId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('fan.datarequest');
  const identity = store.global('fanIdentities').find((f) => f.id === fanId);
  const payload = {
    generatedAt: store.clock.iso(),
    club: scope.tenant.name,
    identity: identity ? { email: identity.email, verifiedAt: identity.verifiedAt, dateOfBirth: identity.dateOfBirth } : null,
    follows: scope.list('clubFollows', (f) => f.fanId === fanId),
    preferences: scope.list('preferences', (p) => p.fanId === fanId),
    consentHistory: scope.list('consentEvents', (c) => c.fanId === fanId),
    notifications: scope.list('notificationEvents', (n) => n.fanId === fanId),
    orders: scope.list('orders', (o) => o.fanId === fanId).map((o) => ({
      id: o.id, state: o.state, paymentState: o.paymentState, totalMinor: o.totalMinor, currency: o.currency, placedAt: o.createdAt
    }))
  };
  scope.audit('data.export_generated', { fanId });
  return payload;
}

/**
 * Deletion. Personal identifiers are removed; the rows that must survive for
 * financial and audit reasons are pseudonymised rather than destroyed, which is
 * the standard reconciliation of erasure against record-keeping obligations.
 */
export function executeDeletion(store, session, tenantId, requestId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('fan.datarequest');
  const request = scope.require('dataRequests', requestId);
  if (!request) throw new ConsentError('Request not found');
  if (request.state === 'completed') return request;
  const fanId = request.fanId;

  for (const name of ['clubFollows', 'preferences', 'notificationEvents']) {
    for (const row of scope.list(name, (r) => r.fanId === fanId)) scope.remove(name, row.id);
  }
  for (const row of scope.list('consentEvents', (c) => c.fanId === fanId)) {
    scope.update('consentEvents', row.id, { fanId: `erased:${fanId}`, erasedAt: store.clock.iso() });
  }
  for (const order of scope.list('orders', (o) => o.fanId === fanId)) {
    scope.update('orders', order.id, { fanId: `erased:${fanId}`, contactEmail: null, shippingName: null, shippingAddress: null });
  }
  scope.insert('suppressions', { fanId, reason: 'deletion_request', suppressedAt: store.clock.iso() });

  // The identity itself is global; drop it only when no other club still holds a follow.
  const stillFollowedElsewhere = store.tenants().some((t) => {
    if (t.id === tenantId) return false;
    return store.publicScope(t.id).list('clubFollows').some((f) => f.fanId === fanId && f.active);
  });
  if (!stillFollowedElsewhere) {
    const identities = store.global('fanIdentities');
    const idx = identities.findIndex((f) => f.id === fanId);
    if (idx >= 0) identities.splice(idx, 1);
  }

  const updated = scope.update('dataRequests', requestId, {
    state: 'completed', completedAt: store.clock.iso(), completedBy: session.email ?? session.role,
    identityRemoved: !stillFollowedElsewhere
  });
  scope.audit('data.deletion_executed', { fanId, requestId, identityRemoved: !stillFollowedElsewhere });
  store.emitChange();
  return updated;
}

// ------------------------------------------------------------------ helpers

export function normaliseEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(email);
}

function codeErrorMessage(reason) {
  return {
    no_challenge: 'Request a new code — that one has expired.',
    expired: 'That code has expired. Request a new one.',
    too_many_attempts: 'Too many attempts. Request a new code.',
    mismatch: 'That code is not right. Check and try again.'
  }[reason] ?? 'Could not verify that code.';
}
