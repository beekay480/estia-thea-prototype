/**
 * Football administration and the match-day operator console.
 *
 * The operator console is the highest-stakes screen in the product: it is what
 * makes the "operator updates live match; fan sees event p95 ≤ 5 seconds" proof
 * real, and what the operator-discipline gate is measured on.
 */

import { html, raw, formatDate, formatNumber } from '../../dom.js';
import { pill, notice, emptyState, statCard, fixtureRow } from '../../components.js';
import { pageHeader } from '../shell.js';
import {
  MATCH_EVENT_TYPES, timeline, scoreline, fixtureCompliance,
  upcomingFixtures, liveFixture
} from '../../../core/services/football.js';
import { formatDate as fmtDate } from '../../dom.js';
import { LIVE_LATENCY_TARGET_MS } from '../../../core/realtime.js';
import { percentile } from '../../../core/events.js';

export function footballSection(ctx, scope, tenant) {
  const fixtures = scope.list('fixtures').sort((a, b) => Date.parse(b.kickOff) - Date.parse(a.kickOff));
  const players = scope.list('players').sort((a, b) => a.shirtNumber - b.shirtNumber);
  const opponents = scope.list('opponents');
  const compliance = fixtureCompliance(scope);

  return html`
    ${pageHeader('Football', 'Squad, fixture calendar and results. Locked results are the source for statistics, recaps and sponsor reporting.')}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Fixtures', formatNumber(fixtures.length), `${formatNumber(fixtures.filter((f) => f.state === 'locked').length)} locked`)}
      ${statCard('Compliance', compliance.pct === null ? '—' : `${compliance.pct}%`, `${compliance.onTime}/${compliance.played} on time · target ${compliance.target}%`)}
      ${statCard('Squad', formatNumber(players.length), `${formatNumber(scope.list('staff').length)} staff`)}
    </div>

    ${compliance.pct !== null && compliance.pct < compliance.target
      ? notice('warn', `Fixture compliance is below the ${compliance.target}% gate`,
          'A result that is not locked inside the window counts against the operator-discipline stop-loss rule.')
      : ''}

    <div class="grid grid--main" style="margin-top:18px">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Fixture calendar</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Kick-off</th><th>Opponent</th><th>H/A</th><th>State</th><th class="num">Score</th><th></th></tr></thead>
              <tbody>
                ${fixtures.map((f) => html`
                  <tr>
                    <td class="small">${formatDate(f.kickOff, { withTime: true, timezone: tenant.timezone })}</td>
                    <td>${scope.get('opponents', f.opponentId)?.name ?? '—'}</td>
                    <td>${f.homeAway === 'home' ? 'H' : 'A'}</td>
                    <td>${fixtureStateBadge(f)}</td>
                    <td class="num">${['locked', 'live', 'half_time', 'full_time'].includes(f.state) ? `${f.homeScore}–${f.awayScore}` : '—'}</td>
                    <td class="num">
                      ${['scheduled', 'squads_confirmed', 'live', 'half_time', 'full_time'].includes(f.state)
                        ? html`<a class="btn btn--sm btn--subtle" href="#/admin/matchday/${f.id}">Operate</a>`
                        : html`<a class="btn btn--sm btn--subtle" href="#/c/${tenant.slug}/match/${f.id}" target="_blank" rel="noopener">View</a>`}
                    </td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
        </div>

        ${calendarImportCard(ctx, scope, tenant)}

        <form class="card" data-form="create-fixture">
          <div class="card__head"><h2>Add a fixture</h2></div>
          <div class="card__body grid grid--2">
            <div class="field">
              <label for="fx-opponent">Opponent</label>
              <select id="fx-opponent" name="opponentId" required>
                ${opponents.map((o) => html`<option value="${o.id}">${o.name}</option>`)}
              </select>
            </div>
            <div class="field">
              <label for="fx-kickoff">Kick-off</label>
              <input id="fx-kickoff" name="kickOff" type="datetime-local" required />
            </div>
            <div class="field">
              <label for="fx-ha">Home or away</label>
              <select id="fx-ha" name="homeAway"><option value="home">Home</option><option value="away">Away</option></select>
            </div>
            <div class="field">
              <label for="fx-comp">Competition</label>
              <select id="fx-comp" name="competitionId">
                ${scope.list('competitions').map((c) => html`<option value="${c.id}">${c.name}</option>`)}
              </select>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Add fixture</button></div>
        </form>
      </div>

      <div class="card">
        <div class="card__head"><h2>Squad</h2><span class="spacer"></span><span class="small muted">${players.length}</span></div>
        <div class="card__body">
          <table class="table--compact">
            <thead><tr><th class="num">#</th><th>Player</th><th>Pos</th></tr></thead>
            <tbody>
              ${players.map((p) => html`
                <tr><td class="num">${p.shirtNumber}</td><td>${p.firstName} ${p.lastName}</td><td>${p.position}</td></tr>`)}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

// ------------------------------------------------------- match-day console

export function matchdaySection(ctx, scope, tenant, fixtureId) {
  const live = liveFixture(scope);
  const target = fixtureId
    ? scope.get('fixtures', fixtureId)
    : live ?? upcomingFixtures(scope, 1)[0] ?? scope.list('fixtures').sort((a, b) => Date.parse(b.kickOff) - Date.parse(a.kickOff))[0];

  if (!target) {
    return html`${pageHeader('Match day', 'Run a live fixture.')}${emptyState('No fixture in the calendar yet. Add one under Football.')}`;
  }

  const line = scoreline(scope, target);
  const events = timeline(scope, target.id).reverse();
  const lineup = scope.find('lineups', (l) => l.fixtureId === target.id);
  const players = scope.list('players').sort((a, b) => a.shirtNumber - b.shirtNumber);
  const canLock = scope.can('match.lock');
  const canCorrect = scope.can('match.correct');
  const latencies = scope.list('analyticsEvents', (e) => e.name === 'match_event_delivered' && e.props.matchId === target.id)
    .map((e) => e.props.latencyMs);
  const p95 = percentile(latencies, 95);

  const others = scope.list('fixtures', (f) => f.id !== target.id && ['scheduled', 'squads_confirmed', 'live', 'half_time', 'full_time'].includes(f.state))
    .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff));

  return html`
    ${pageHeader('Match day',
      `${line.homeName} v ${line.awayName} · ${formatDate(target.kickOff, { withTime: true, timezone: tenant.timezone })}`,
      html`<a class="btn btn--ghost btn--sm" href="#/c/${tenant.slug}/match/${target.id}" target="_blank" rel="noopener">Open the supporter view</a>`)}

    ${others.length ? html`
      <div class="row" style="margin-bottom:16px">
        <span class="small muted">Other fixtures:</span>
        ${others.slice(0, 4).map((f) => html`
          <a class="btn btn--subtle btn--sm" href="#/admin/matchday/${f.id}">
            ${scope.get('opponents', f.opponentId)?.name ?? 'Opponent'} · ${formatDate(f.kickOff)}</a>`)}
      </div>` : ''}

    <div class="grid grid--main">
      <div class="stack">
        <div class="scoreboard">
          <div class="scoreboard__teams">
            <div class="scoreboard__team"><span>${line.homeName}</span></div>
            <div>
              <div class="scoreboard__score">${line.homeScore} – ${line.awayScore}</div>
              <div class="scoreboard__state">
                ${['live', 'half_time'].includes(target.state)
                  ? html`<span class="pill pill--live"><span class="live-dot"></span>${target.state === 'half_time' ? 'Half time' : 'Live'}</span>`
                  : pill(target.state.replace('_', ' '))}
              </div>
            </div>
            <div class="scoreboard__team"><span>${line.awayName}</span></div>
          </div>
        </div>

        ${target.state === 'scheduled' ? html`
          <form class="card" data-form="confirm-squads">
            <input type="hidden" name="fixtureId" value="${target.id}" />
            <div class="card__head"><h2>Confirm the squads</h2></div>
            <div class="card__body">
              ${notice('info', 'Kick-off is blocked until both squads are confirmed.',
                'A starting eleven of exactly 11 is required, and every player must be in this club\'s squad.')}
              <p class="eyebrow" style="margin-top:14px">Starting eleven — select 11</p>
              <div class="grid grid--3" style="gap:4px">
                ${players.map((p, i) => html`
                  <label class="field--inline" style="margin:0;font-weight:400;font-size:13px">
                    <input type="checkbox" name="starting" value="${p.id}" ${raw(i < 11 ? 'checked' : '')} />
                    <span>${p.shirtNumber} ${p.lastName}<br><span class="tiny muted">${p.position}</span></span>
                  </label>`)}
              </div>
              <p class="eyebrow" style="margin-top:16px">Substitutes</p>
              <div class="grid grid--3" style="gap:4px">
                ${players.map((p, i) => html`
                  <label class="field--inline" style="margin:0;font-weight:400;font-size:13px">
                    <input type="checkbox" name="bench" value="${p.id}" ${raw(i >= 11 && i < 18 ? 'checked' : '')} />
                    <span>${p.shirtNumber} ${p.lastName}</span>
                  </label>`)}
              </div>
            </div>
            <div class="card__foot row row--end"><button type="submit">Confirm squads</button></div>
          </form>` : ''}

        ${target.state === 'squads_confirmed' ? html`
          <div class="card"><div class="card__body stack">
            ${notice('ok', 'Squads confirmed', `${lineup?.starting.length ?? 0} starting, ${lineup?.bench.length ?? 0} on the bench. Confirmed by ${lineup?.confirmedBy ?? '—'}.`)}
            <button class="btn--block" data-action="start-match" data-id="${target.id}">Kick off</button>
          </div></div>` : ''}

        ${['live', 'half_time', 'full_time'].includes(target.state) ? html`
          <form class="card" data-form="record-event">
            <input type="hidden" name="fixtureId" value="${target.id}" />
            <div class="card__head"><h2>Record an event</h2></div>
            <div class="card__body grid grid--2">
              <div class="field">
                <label for="ev-type">Event</label>
                <select id="ev-type" name="type" required>
                  ${Object.entries(MATCH_EVENT_TYPES).map(([key, def]) => html`<option value="${key}">${def.label}</option>`)}
                </select>
              </div>
              <div class="field">
                <label for="ev-minute">Minute</label>
                <input id="ev-minute" name="minute" type="number" min="0" max="130" value="${suggestedMinute(target, scope)}" required />
              </div>
              <div class="field">
                <label for="ev-side">Side</label>
                <select id="ev-side" name="side">
                  <option value="club">${tenant.shortName}</option>
                  <option value="opponent">${line.opponent?.name ?? 'Opponent'}</option>
                </select>
              </div>
              <div class="field">
                <label for="ev-player">Player (club events)</label>
                <select id="ev-player" name="playerId">
                  <option value="">—</option>
                  ${(lineup ? players.filter((p) => [...lineup.starting, ...lineup.bench].includes(p.id)) : players)
                    .map((p) => html`<option value="${p.id}">${p.shirtNumber} ${p.firstName} ${p.lastName}</option>`)}
                </select>
              </div>
              <div class="field" style="grid-column:1/-1">
                <label for="ev-opp">Opponent player name (opponent events)</label>
                <input id="ev-opp" name="opponentPlayerName" placeholder="Opposition forward" />
              </div>
              <div class="field" style="grid-column:1/-1">
                <label for="ev-note">Note</label>
                <input id="ev-note" name="note" placeholder="Optional detail shown on the timeline" />
              </div>
            </div>
            <div class="card__foot row row--between">
              <span class="small muted">Publishes to connected supporters immediately.</span>
              <button type="submit">Record and publish</button>
            </div>
          </form>` : ''}

        ${target.state === 'locked' ? html`
          <div class="card"><div class="card__body stack">
            ${notice('ok', 'Result locked',
              `${formatDate(target.resultLockedAt, { withTime: true, timezone: tenant.timezone })} by ${target.resultLockedBy}. ${target.lockedOnTime ? 'Inside' : 'Outside'} the compliance window.`)}
            ${canCorrect ? html`
              <form data-form="correct-result" class="stack">
                <input type="hidden" name="fixtureId" value="${target.id}" />
                <p class="eyebrow">Correct the locked result</p>
                <div class="grid grid--2">
                  <div class="field"><label for="ch">Home score</label><input id="ch" name="homeScore" type="number" min="0" value="${target.homeScore}" required /></div>
                  <div class="field"><label for="ca">Away score</label><input id="ca" name="awayScore" type="number" min="0" value="${target.awayScore}" required /></div>
                </div>
                <div class="field">
                  <label for="creason">Reason</label>
                  <input id="creason" name="reason" minlength="8" required placeholder="League confirmed a disallowed goal" />
                  <span class="field__hint">Recorded in the audit trail and shown publicly on the match centre.</span>
                </div>
                <button type="submit" class="btn--subtle">Submit correction</button>
              </form>` : ''}
            ${(target.corrections ?? []).length ? html`
              <ul class="audit-list">
                ${target.corrections.map((c) => html`<li>
                  <span class="audit-list__action">${c.from.homeScore}–${c.from.awayScore} → ${c.to.homeScore}–${c.to.awayScore}</span>
                  <span class="audit-list__meta">${formatDate(c.at, { withTime: true })} · ${c.by}</span>
                  <span class="audit-list__detail">${c.reason}</span></li>`)}
              </ul>` : ''}
          </div></div>` : ''}
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Delivery</h2></div>
          <div class="card__body stack">
            <div class="stat-grid">
              ${statCard('Live p95', p95 === null ? '—' : `${formatNumber(p95)} ms`, `Target ${LIVE_LATENCY_TARGET_MS / 1000}s`)}
              ${statCard('Delivered', formatNumber(latencies.length), 'Events reaching supporters')}
            </div>
            <div class="field" style="margin:0">
              <label for="transport">Transport</label>
              <select id="transport" data-change="switch-transport">
                <option value="pubsub" ${raw(ctx.platform.realtime.transport.mode === 'pubsub' ? 'selected' : '')}>Managed pub/sub (default)</option>
                <option value="polling" ${raw(ctx.platform.realtime.transport.mode === 'polling' ? 'selected' : '')}>Polling fallback (weak network)</option>
              </select>
              <span class="field__hint">
                The fallback buffers events and flushes on an interval. Switch it here to see the supporter
                experience degrade gracefully rather than break.
              </span>
            </div>
            ${ctx.platform.realtime.transport.mode === 'polling'
              ? html`<button class="btn--subtle btn--block" data-action="flush-poll">Flush the poll queue now</button>` : ''}
          </div>
        </div>

        ${['live', 'half_time', 'full_time'].includes(target.state) && canLock ? html`
          <div class="card"><div class="card__body stack">
            <p class="small muted" style="margin:0">
              Locking makes this result the source for statistics, recaps and sponsor surfaces.
              After locking, only a reasoned correction can change it.
            </p>
            <button class="btn--block" data-action="lock-result" data-id="${target.id}">Approve and lock the final result</button>
          </div></div>` : ''}

        <div class="card">
          <div class="card__head"><h2>Event log</h2><span class="spacer"></span><span class="small muted">${events.length}</span></div>
          <div class="card__body">
            ${events.length ? html`
              <ul class="timeline">
                ${events.map((e) => {
                  const player = e.playerId ? scope.get('players', e.playerId) : null;
                  return html`<li>
                    <span class="timeline__minute">${e.minute}'</span>
                    <span><span class="timeline__what">${MATCH_EVENT_TYPES[e.type]?.label ?? e.type}</span>
                    <span class="timeline__who">${player ? `${player.firstName} ${player.lastName}` : (e.opponentPlayerName || (e.side === 'club' ? tenant.shortName : line.opponent?.name ?? 'Opponent'))}</span></span>
                  </li>`;
                })}
              </ul>` : emptyState('No events recorded yet.')}
          </div>
        </div>
      </div>
    </div>`;
}

function suggestedMinute(fixture, scope) {
  const events = scope.list('matchEvents', (e) => e.fixtureId === fixture.id);
  if (!events.length) return 1;
  return Math.min(120, Math.max(...events.map((e) => e.minute)) + 1);
}

function fixtureStateBadge(fixture) {
  const map = {
    scheduled: ['Scheduled', 'ghost'],
    squads_confirmed: ['Squads confirmed', 'info'],
    live: ['Live', 'bad'],
    half_time: ['Half time', 'bad'],
    full_time: ['Full time', 'warn'],
    locked: ['Locked', 'ok'],
    postponed: ['Postponed', 'ghost'],
    abandoned: ['Abandoned', 'ghost']
  };
  const [label, kind] = map[fixture.state] ?? [fixture.state, 'ghost'];
  return pill(label, kind);
}


/**
 * Fixture calendar import.
 *
 * Two steps on purpose. A club's season arrives as a spreadsheet export with its
 * own spelling of opponent names and at least one line that will not parse, so the
 * operator sees exactly what would be created — and exactly which lines could not
 * be read — before anything is written. Re-importing a corrected file is the normal
 * case, and a fixture already on the calendar is skipped rather than duplicated.
 */
function calendarImportCard(ctx, scope, tenant) {
  const preview = ctx.calendarPreview?.[tenant.id] ?? null;

  return html`
    <div class="card">
      <div class="card__head"><h2>Import fixture calendar</h2></div>
      <div class="card__body stack">
        ${preview ? html`
          ${preview.rows.length
            ? notice('ok', `${preview.rows.length} fixture${preview.rows.length === 1 ? '' : 's'} ready to import`,
                'Opponents, competitions and venues named below are matched to existing records, or created if the club has not played them before.')
            : notice('warn', 'Nothing to import', 'No line in that calendar could be read as a fixture.')}

          ${preview.rows.length ? html`
            <div class="table-wrap">
              <table class="table--compact">
                <thead><tr><th>Kick-off</th><th>Opponent</th><th>H/A</th><th>Competition</th><th>Venue</th></tr></thead>
                <tbody>
                  ${preview.rows.map((row) => html`
                    <tr>
                      <td>${fmtDate(row.kickOff, { withTime: true, timezone: tenant.timezone })}</td>
                      <td>${row.opponentName}${scope.find('opponents', (o) => o.name.toLowerCase() === row.opponentName.toLowerCase())
                        ? '' : html` ${pill('new', 'info')}`}</td>
                      <td>${row.homeAway === 'home' ? 'H' : 'A'}</td>
                      <td>${row.competitionName || '—'}</td>
                      <td>${row.venueName || '—'}</td>
                    </tr>`)}
                </tbody>
              </table>
            </div>` : ''}

          ${preview.errors.length ? html`
            <div class="notice notice--warn">
              <div>
                <strong>${preview.errors.length} line${preview.errors.length === 1 ? '' : 's'} could not be read</strong>
                <ul class="small">
                  ${preview.errors.map((e) => html`<li>Line ${e.line}: ${e.reason} <span class="mono tiny">${e.text}</span></li>`)}
                </ul>
                <div class="small">These are skipped. Fix them in the file and import again — fixtures already added will not be duplicated.</div>
              </div>
            </div>` : ''}

          <div class="row">
            <button data-action="confirm-calendar-import" ${raw(preview.rows.length ? '' : 'disabled')}>
              Import ${preview.rows.length} fixture${preview.rows.length === 1 ? '' : 's'}
            </button>
            <button class="btn--subtle" data-action="cancel-calendar-import">Start again</button>
          </div>` : html`
          <p class="small muted" style="margin:0">
            Paste the season as one fixture per line:
            <span class="mono">kick-off, opponent, home or away, competition, venue</span>.
            Everything after the opponent is optional, a header row is skipped, and a bare date kicks off at 15:00.
          </p>
          <form data-form="preview-calendar" class="stack">
            <div class="field" style="margin:0">
              <label class="visually-hidden" for="calendar">Fixture calendar</label>
              <textarea id="calendar" name="calendar" class="mono" style="min-height:130px"
                placeholder="2026-09-13 15:00, Kumasi Royals, home, ${scope.tenant.country} Premier League, ${tenant.stadium ?? 'Home ground'}"></textarea>
            </div>
            <button class="btn--subtle" type="submit">Check this calendar</button>
          </form>`}
      </div>
    </div>`;
}
