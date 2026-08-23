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

// ------------------------------------------------------- calendar import

/**
 * Parse a pasted or uploaded fixture calendar.
 *
 * Clubs supply their season as a spreadsheet export, so the format is one fixture
 * per line: `kick-off, opponent, home|away, competition, venue`. Everything after
 * the opponent is optional. A header row is tolerated and skipped.
 *
 * Parsing is separated from importing so the console can show the operator exactly
 * what will be created — and exactly which lines it could not read — before
 * anything is written.
 */
export function parseFixtureCalendar(text) {
  const rows = [];
  const errors = [];
  const lines = String(text ?? '').split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;
    if (index === 0 && /kick.?off|opponent|date/i.test(line) && !/\d{4}/.test(line)) return; // header

    const parts = splitRow(line);
    const [when, opponent, homeAway = 'home', competition = '', venue = ''] = parts;
    const lineNumber = index + 1;

    if (!when || !opponent) {
      errors.push({ line: lineNumber, text: line, reason: 'Needs at least a kick-off time and an opponent.' });
      return;
    }
    const kickOff = parseKickOff(when);
    if (!kickOff) {
      errors.push({ line: lineNumber, text: line, reason: `Could not read "${when}" as a date and time.` });
      return;
    }
    const side = String(homeAway).trim().toLowerCase();
    if (side && !['home', 'away', 'h', 'a'].includes(side)) {
      errors.push({ line: lineNumber, text: line, reason: `"${homeAway}" is not home or away.` });
      return;
    }
    rows.push({
      line: lineNumber,
      kickOff,
      opponentName: opponent.trim(),
      homeAway: side.startsWith('a') ? 'away' : 'home',
      competitionName: competition.trim(),
      venueName: venue.trim()
    });
  });

  return { rows, errors };
}

/** Split on commas or tabs, respecting quoted fields from a spreadsheet export. */
function splitRow(line) {
  if (line.includes('\t')) return line.split('\t').map((p) => p.trim());
  const out = [];
  let current = '';
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { out.push(current.trim()); current = ''; }
    else current += char;
  }
  out.push(current.trim());
  return out;
}

/**
 * Accepts `2026-09-13 15:00`, `2026-09-13T15:00`, `13/09/2026 15:00` and a bare
 * date (kick-off defaults to 15:00, the usual weekend slot).
 */
export function parseKickOff(value) {
  const raw = String(value).trim();

  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(raw);
  if (dmy) {
    const [, d, m, y, hh = '15', mm = '00'] = dmy;
    return isoFrom(Number(y), Number(m), Number(d), Number(hh), Number(mm));
  }

  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(raw);
  if (ymd) {
    const [, y, m, d, hh = '15', mm = '00'] = ymd;
    return isoFrom(Number(y), Number(m), Number(d), Number(hh), Number(mm));
  }

  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function isoFrom(y, m, d, hh, mm) {
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  const date = new Date(Date.UTC(y, m - 1, d, hh, mm));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null; // rejects 31 February
  return date.toISOString();
}

/**
 * Import a parsed calendar. Opponents, competitions and venues named in the file
 * are matched case-insensitively and created when absent, because a club's
 * spreadsheet is the source of those names.
 *
 * A fixture already on the calendar for the same opponent and kick-off is skipped
 * rather than duplicated — operators re-import a corrected file more often than
 * they import a clean one.
 */
export function importFixtureCalendar(store, session, tenantId, text) {
  const scope = store.scoped(session, tenantId);
  scope.assert('squad.manage');
  const { rows, errors } = parseFixtureCalendar(text);

  const season = scope.find('seasons', (s) => s.current);
  const created = [];
  const skipped = [];

  for (const row of rows) {
    const opponent = findOrCreate(scope, 'opponents', (o) => sameName(o.name, row.opponentName), () => ({
      name: row.opponentName,
      shortName: row.opponentName.split(/\s+/)[0],
      crest: row.opponentName.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
    }));

    const competition = row.competitionName
      ? findOrCreate(scope, 'competitions', (c) => sameName(c.name, row.competitionName), () => ({ name: row.competitionName, kind: 'league' }))
      : scope.list('competitions')[0] ?? null;

    const venue = row.venueName
      ? findOrCreate(scope, 'venues', (v) => sameName(v.name, row.venueName), () => ({ name: row.venueName }))
      : scope.list('venues')[0] ?? null;

    const duplicate = scope.find('fixtures', (f) => f.opponentId === opponent.id && f.kickOff === row.kickOff);
    if (duplicate) {
      skipped.push({ ...row, reason: 'Already on the calendar.' });
      continue;
    }

    created.push(createFixture(store, session, tenantId, {
      seasonId: season?.id ?? null,
      competitionId: competition?.id ?? null,
      venueId: venue?.id ?? null,
      opponentId: opponent.id,
      homeAway: row.homeAway,
      kickOff: row.kickOff
    }));
  }

  scope.audit('fixture.calendar_imported', {
    imported: created.length, skipped: skipped.length, unreadable: errors.length
  });
  return { created, skipped, errors };
}

function findOrCreate(scope, collection, match, build) {
  return scope.find(collection, match) ?? scope.insert(collection, build());
}

function sameName(a, b) {
  return String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
}
