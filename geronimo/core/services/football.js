/**
 * Football data & match centre.
 *
 * Acceptance proof: "Operator updates live match; fan sees event p95 ≤ 5 seconds
 * under pilot load; final result locks with audit."
 *
 * Correction after lock is a separate permission from scoring, because a locked
 * result is the source for recaps, stats and sponsor surfaces — the audit trail
 * has to show who changed history and why.
 */

import { LIVE_LATENCY_TARGET_MS } from '../realtime.js';

export const MATCH_STATES = ['scheduled', 'squads_confirmed', 'live', 'half_time', 'full_time', 'locked', 'postponed', 'abandoned'];

export const MATCH_EVENT_TYPES = {
  goal: { label: 'Goal', affectsScore: true, needsPlayer: true },
  own_goal: { label: 'Own goal', affectsScore: true, needsPlayer: true, scoresForOpponent: true },
  penalty_scored: { label: 'Penalty scored', affectsScore: true, needsPlayer: true },
  penalty_missed: { label: 'Penalty missed', affectsScore: false, needsPlayer: true },
  yellow_card: { label: 'Yellow card', affectsScore: false, needsPlayer: true },
  second_yellow: { label: 'Second yellow', affectsScore: false, needsPlayer: true },
  red_card: { label: 'Red card', affectsScore: false, needsPlayer: true },
  substitution: { label: 'Substitution', affectsScore: false, needsPlayer: true },
  assist: { label: 'Assist', affectsScore: false, needsPlayer: true },
  kick_off: { label: 'Kick-off', affectsScore: false, needsPlayer: false },
  half_time: { label: 'Half time', affectsScore: false, needsPlayer: false },
  second_half: { label: 'Second half', affectsScore: false, needsPlayer: false },
  full_time: { label: 'Full time', affectsScore: false, needsPlayer: false },
  var_check: { label: 'VAR check', affectsScore: false, needsPlayer: false },
  note: { label: 'Note', affectsScore: false, needsPlayer: false }
};

export class MatchWorkflowError extends Error {}

export function createFixture(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('squad.manage');
  if (!draft.opponentId) throw new MatchWorkflowError('A fixture needs an opponent');
  if (!draft.kickOff) throw new MatchWorkflowError('A fixture needs a kick-off time');
  const fixture = scope.insert('fixtures', {
    seasonId: draft.seasonId ?? null,
    competitionId: draft.competitionId ?? null,
    opponentId: draft.opponentId,
    venueId: draft.venueId ?? null,
    homeAway: draft.homeAway ?? 'home',
    kickOff: draft.kickOff,
    state: 'scheduled',
    homeScore: 0,
    awayScore: 0,
    resultLockedAt: null,
    corrections: []
  });
  scope.audit('fixture.created', { fixtureId: fixture.id, kickOff: fixture.kickOff });
  return fixture;
}

/**
 * Squads confirmed. The match cannot start without them, which is what makes the
 * "operator confirms squads → starts match" journey testable.
 */
export function confirmSquads(store, session, tenantId, fixtureId, { starting = [], bench = [] }) {
  const scope = store.scoped(session, tenantId);
  scope.assert('match.score');
  const fixture = scope.require('fixtures', fixtureId);
  if (!fixture) throw new MatchWorkflowError('Fixture not found');
  if (fixture.state === 'locked') throw new MatchWorkflowError('Result is locked');
  if (starting.length !== 11) throw new MatchWorkflowError(`A starting eleven needs 11 players (got ${starting.length})`);

  const known = new Set(scope.list('players').map((p) => p.id));
  for (const id of [...starting, ...bench]) {
    if (!known.has(id)) throw new MatchWorkflowError('Line-up contains a player from outside this squad');
  }

  const existing = scope.find('lineups', (l) => l.fixtureId === fixtureId);
  const payload = { fixtureId, starting, bench, confirmedAt: store.clock.iso(), confirmedBy: session.email ?? session.role };
  const lineup = existing ? scope.update('lineups', existing.id, payload) : scope.insert('lineups', payload);

  scope.update('fixtures', fixtureId, { state: 'squads_confirmed' });
  scope.audit('match.squads_confirmed', { fixtureId, starting: starting.length, bench: bench.length });
  return lineup;
}

export function startMatch(store, session, tenantId, fixtureId, realtime) {
  const scope = store.scoped(session, tenantId);
  scope.assert('match.score');
  const fixture = scope.require('fixtures', fixtureId);
  if (!fixture) throw new MatchWorkflowError('Fixture not found');
  if (fixture.state !== 'squads_confirmed') {
    throw new MatchWorkflowError('Confirm both squads before kick-off');
  }
  scope.update('fixtures', fixtureId, { state: 'live', startedAt: store.clock.iso(), startedAtMs: store.clock.now() });
  recordMatchEvent(store, session, tenantId, fixtureId, { type: 'kick_off', minute: 0 }, realtime);
  scope.audit('match.started', { fixtureId });
  return scope.require('fixtures', fixtureId);
}

/**
 * Record a match event, update the score and publish it to connected supporters.
 * The publish carries the record timestamp so the latency gate measures the real
 * operator-to-supporter path, not just the render.
 */
export function recordMatchEvent(store, session, tenantId, fixtureId, draft, realtime = null) {
  const scope = store.scoped(session, tenantId);
  scope.assert('match.score');
  const fixture = scope.require('fixtures', fixtureId);
  if (!fixture) throw new MatchWorkflowError('Fixture not found');
  if (fixture.state === 'locked') throw new MatchWorkflowError('Result is locked — use a correction');
  if (!['live', 'half_time', 'squads_confirmed', 'full_time'].includes(fixture.state)) {
    throw new MatchWorkflowError(`Cannot record events while the match is ${fixture.state}`);
  }
  const def = MATCH_EVENT_TYPES[draft.type];
  if (!def) throw new MatchWorkflowError(`Unknown match event: ${draft.type}`);
  if (def.needsPlayer && !draft.playerId && !draft.opponentPlayerName) {
    throw new MatchWorkflowError(`${def.label} needs a player`);
  }
  if (draft.playerId) {
    const player = scope.require('players', draft.playerId);
    if (!player) throw new MatchWorkflowError('Unknown player');
  }

  const event = scope.insert('matchEvents', {
    fixtureId,
    type: draft.type,
    minute: Number(draft.minute ?? 0),
    addedTime: Number(draft.addedTime ?? 0),
    side: draft.side ?? 'club',              // 'club' | 'opponent'
    playerId: draft.playerId ?? null,
    opponentPlayerName: draft.opponentPlayerName ?? null,
    note: draft.note ?? '',
    recordedBy: session.email ?? session.role,
    recordedAtMs: store.clock.now()
  });

  applyScore(scope, fixture, event, def);
  if (draft.type === 'half_time') scope.update('fixtures', fixtureId, { state: 'half_time' });
  if (draft.type === 'second_half') scope.update('fixtures', fixtureId, { state: 'live' });
  if (draft.type === 'full_time') scope.update('fixtures', fixtureId, { state: 'full_time' });

  scope.track('match_event_recorded', { matchId: fixtureId, eventType: event.type, minute: event.minute });
  scope.audit('match.event_recorded', { fixtureId, eventId: event.id, type: event.type, minute: event.minute });

  if (realtime) realtime.publishMatchEvent(tenantId, fixtureId, event);
  return event;
}

function applyScore(scope, fixture, event, def) {
  if (!def.affectsScore) return;
  // An own goal credits the other side.
  const scoringSide = def.scoresForOpponent
    ? (event.side === 'club' ? 'opponent' : 'club')
    : event.side;
  const clubIsHome = fixture.homeAway === 'home';
  const field = (scoringSide === 'club') === clubIsHome ? 'homeScore' : 'awayScore';
  scope.update('fixtures', fixture.id, { [field]: (fixture[field] ?? 0) + 1 });
}

/**
 * Lock the final result. `match.lock` is deliberately a distinct permission and
 * the lock records whether it happened inside the compliance window, which feeds
 * the operator-discipline gate ("≥ 90 % fixtures/results updated on time").
 */
export function lockResult(store, session, tenantId, fixtureId, { onTimeWindowHours = 2 } = {}) {
  const scope = store.scoped(session, tenantId);
  scope.assert('match.lock');
  const fixture = scope.require('fixtures', fixtureId);
  if (!fixture) throw new MatchWorkflowError('Fixture not found');
  if (fixture.state === 'locked') return fixture;
  if (!['full_time', 'live', 'half_time'].includes(fixture.state)) {
    throw new MatchWorkflowError('Only a played match can be locked');
  }
  const kickOffMs = Date.parse(fixture.kickOff);
  const onTime = store.clock.now() - kickOffMs <= (onTimeWindowHours + 2) * 3600 * 1000;
  const locked = scope.update('fixtures', fixtureId, {
    state: 'locked',
    resultLockedAt: store.clock.iso(),
    resultLockedBy: session.email ?? session.role,
    lockedOnTime: onTime
  });
  scope.track('result_locked', { matchId: fixtureId, onTime });
  scope.audit('match.result_locked', {
    fixtureId, homeScore: locked.homeScore, awayScore: locked.awayScore, onTime
  });
  return locked;
}

/** A locked result can only be changed by an explicit, reasoned correction. */
export function correctResult(store, session, tenantId, fixtureId, { homeScore, awayScore, reason }) {
  const scope = store.scoped(session, tenantId);
  scope.assert('match.correct');
  if (!reason || reason.trim().length < 8) {
    throw new MatchWorkflowError('A correction needs a written reason of at least 8 characters');
  }
  const fixture = scope.require('fixtures', fixtureId);
  if (!fixture || fixture.state !== 'locked') throw new MatchWorkflowError('Only a locked result can be corrected');
  const correction = {
    at: store.clock.iso(),
    by: session.email ?? session.role,
    from: { homeScore: fixture.homeScore, awayScore: fixture.awayScore },
    to: { homeScore, awayScore },
    reason: reason.trim()
  };
  const updated = scope.update('fixtures', fixtureId, {
    homeScore, awayScore, corrections: [...(fixture.corrections ?? []), correction]
  });
  scope.audit('match.result_corrected', { fixtureId, ...correction });
  return updated;
}

// ---------------------------------------------------------------- read side

export function scoreline(scope, fixture) {
  const opponent = fixture.opponentId ? scope.get('opponents', fixture.opponentId) : null;
  const home = fixture.homeAway === 'home';
  return {
    homeName: home ? scope.tenant.shortName : (opponent?.name ?? 'Opponent'),
    awayName: home ? (opponent?.name ?? 'Opponent') : scope.tenant.shortName,
    homeScore: fixture.homeScore ?? 0,
    awayScore: fixture.awayScore ?? 0,
    opponent
  };
}

export function clubResultFor(fixture) {
  const clubScore = fixture.homeAway === 'home' ? fixture.homeScore : fixture.awayScore;
  const otherScore = fixture.homeAway === 'home' ? fixture.awayScore : fixture.homeScore;
  if (clubScore > otherScore) return 'W';
  if (clubScore < otherScore) return 'L';
  return 'D';
}

export function timeline(scope, fixtureId) {
  return scope
    .list('matchEvents', (e) => e.fixtureId === fixtureId)
    .sort((a, b) => (a.minute + a.addedTime / 100) - (b.minute + b.addedTime / 100) || a.id.localeCompare(b.id));
}

export function upcomingFixtures(scope, limit = 5) {
  const now = scope.clock.now();
  return scope
    .list('fixtures', (f) => Date.parse(f.kickOff) >= now && !['locked', 'abandoned'].includes(f.state))
    .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff))
    .slice(0, limit);
}

export function recentResults(scope, limit = 5) {
  return scope
    .list('fixtures', (f) => f.state === 'locked')
    .sort((a, b) => Date.parse(b.kickOff) - Date.parse(a.kickOff))
    .slice(0, limit);
}

export function liveFixture(scope) {
  return scope.find('fixtures', (f) => ['live', 'half_time'].includes(f.state));
}

/** Operator-discipline gate: share of played fixtures locked inside the window. */
export function fixtureCompliance(scope) {
  const played = scope.list('fixtures', (f) => Date.parse(f.kickOff) < scope.clock.now() && f.state !== 'postponed');
  const locked = played.filter((f) => f.state === 'locked');
  const onTime = locked.filter((f) => f.lockedOnTime);
  return {
    played: played.length,
    locked: locked.length,
    onTime: onTime.length,
    pct: played.length ? Math.round((onTime.length / played.length) * 100) : null,
    target: 90
  };
}

export { LIVE_LATENCY_TARGET_MS };
