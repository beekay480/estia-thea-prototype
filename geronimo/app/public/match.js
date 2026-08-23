/**
 * Match centre.
 *
 * Subscribes to the realtime bus for the fixture being viewed. Every delivered
 * event calls `deliver()`, which stamps the operator-to-supporter latency and
 * writes a `match_event_delivered` analytics event — that stream is exactly what
 * the p95 gate reads, so the number on the dashboard is measured, not asserted.
 */

import { html, raw, formatDate, formatNumber } from '../dom.js';
import { crest, pill, sponsorSlot, emptyState, notice } from '../components.js';
import { timeline, scoreline, MATCH_EVENT_TYPES } from '../../core/services/football.js';
import { LIVE_LATENCY_TARGET_MS } from '../../core/realtime.js';

export function matchView(ctx, tenant, scope, visit, fixtureId) {
  const t = ctx.t;
  const fixture = scope.get('fixtures', fixtureId);
  if (!fixture) {
    return { title: 'Match', ads: [], markup: html`<div class="empty">That fixture is not available.</div>` };
  }

  const line = scoreline(scope, fixture);
  const events = timeline(scope, fixtureId);
  const lineup = scope.find('lineups', (l) => l.fixtureId === fixtureId);
  const ad = sponsorSlot(scope, 'match_sponsor', visit, { t });
  const live = ['live', 'half_time'].includes(fixture.state);
  const competition = fixture.competitionId ? scope.get('competitions', fixture.competitionId)?.name : '';
  const venue = fixture.venueId ? scope.get('venues', fixture.venueId)?.name : '';

  scope.track('page_view', { route: `match/${fixtureId}`, referrer: 'internal' });
  scope.track('match_centre_view', { matchId: fixtureId, state: fixture.state });

  return {
    title: `${line.homeName} v ${line.awayName}`,
    description: `Match centre for ${line.homeName} against ${line.awayName}.`,
    ads: [ad],
    markup: html`
      <div class="stack">
        <div class="scoreboard">
          <div class="scoreboard__teams">
            <div class="scoreboard__team">
              ${crest(fixture.homeAway === 'home' ? tenant.crest : (line.opponent?.crest ?? 'OPP'), 'crest--lg')}
              <span>${line.homeName}</span>
            </div>
            <div>
              <div class="scoreboard__score" id="liveScore">${line.homeScore} – ${line.awayScore}</div>
              <div class="scoreboard__state">
                ${live ? html`<span class="pill pill--live"><span class="live-dot"></span>${t('common.live')}</span>` : pill(stateLabel(t, fixture.state))}
              </div>
            </div>
            <div class="scoreboard__team">
              ${crest(fixture.homeAway === 'away' ? tenant.crest : (line.opponent?.crest ?? 'OPP'), 'crest--lg')}
              <span>${line.awayName}</span>
            </div>
          </div>
          <p class="scoreboard__meta">
            <span>${formatDate(fixture.kickOff, { withTime: true, timezone: tenant.timezone })}</span>
            ${competition ? html`<span>${competition}</span>` : ''}
            ${venue ? html`<span>${venue}</span>` : ''}
          </p>
        </div>

        ${live ? html`<div class="notice notice--info" id="liveStatus">
          <div><strong>${t('match.live_updates_on')}</strong>
          <div class="small" id="liveLatency">${t('match.waiting')}</div></div>
        </div>` : ''}

        ${fixture.state === 'locked' ? notice('ok', t('match.result_locked'),
          t('match.result_locked_body', { when: formatDate(fixture.resultLockedAt, { withTime: true, timezone: tenant.timezone }) })) : ''}

        ${(fixture.corrections ?? []).length ? notice('warn', t('match.corrected'),
          fixture.corrections.map((c) => `${c.from.homeScore}–${c.from.awayScore} → ${c.to.homeScore}–${c.to.awayScore}: ${c.reason}`).join(' ')) : ''}

        <div data-ad-index="0">${ad.markup}</div>

        <div class="grid grid--main">
          <div class="card">
            <div class="card__head"><h2>${t('match.events')}</h2><span class="spacer"></span>
              <span class="small muted" id="eventCount">${formatNumber(events.length)}</span></div>
            <div class="card__body">
              <ul class="timeline" id="matchTimeline">
                ${events.length ? events.map((e) => timelineItem(scope, e, tenant)) : ''}
              </ul>
              ${events.length ? '' : emptyState(t('match.no_events'))}
            </div>
          </div>

          <div class="stack">
            ${lineup ? lineupCard(scope, lineup, t) : html`<div class="card"><div class="card__body">${emptyState(t('match.lineups_pending'))}</div></div>`}
          </div>
        </div>
      </div>`,
    /** Live wiring. Returns a teardown the router calls on navigation. */
    onMount(root) {
      if (!live) return () => {};
      const list = root.querySelector('#matchTimeline');
      const scoreEl = root.querySelector('#liveScore');
      const countEl = root.querySelector('#eventCount');
      const latencyEl = root.querySelector('#liveLatency');

      const unsubscribe = ctx.platform.realtime.subscribeToMatch(tenant.id, fixtureId, (message) => {
        const latencyMs = message.deliver ? message.deliver() : 0;
        scope.track('match_event_delivered', { matchId: fixtureId, matchEventId: message.id, latencyMs });

        const node = document.createElement('li');
        node.className = 'is-new';
        node.innerHTML = timelineItem(scope, message, tenant).value.replace(/^<li[^>]*>|<\/li>$/g, '');
        list.prepend(node);

        const current = scope.get('fixtures', fixtureId);
        const refreshed = scoreline(scope, current);
        scoreEl.textContent = `${refreshed.homeScore} – ${refreshed.awayScore}`;
        countEl.textContent = formatNumber(scope.list('matchEvents', (e) => e.fixtureId === fixtureId).length);
        latencyEl.textContent = latencyMs <= LIVE_LATENCY_TARGET_MS
          ? t('match.delivered_in', { ms: latencyMs, target: LIVE_LATENCY_TARGET_MS / 1000 })
          : t('match.over_target', { ms: latencyMs, target: LIVE_LATENCY_TARGET_MS / 1000 });
      });
      return unsubscribe;
    }
  };
}

function timelineItem(scope, event, tenant) {
  const def = MATCH_EVENT_TYPES[event.type] ?? { label: event.type };
  const player = event.playerId ? scope.get('players', event.playerId) : null;
  const who = player ? `${player.firstName} ${player.lastName}` : (event.opponentPlayerName ?? '');
  const side = event.side === 'club' ? tenant.shortName : (scope.get('opponents', scope.get('fixtures', event.fixtureId)?.opponentId)?.name ?? 'Opponent');
  return html`
    <li>
      <span class="timeline__minute">${event.minute}'${event.addedTime ? `+${event.addedTime}` : ''}</span>
      <span>
        <span class="timeline__what">${def.label}</span>
        ${who ? html`<span class="timeline__who">${who} · ${side}</span>` : html`<span class="timeline__who">${side}</span>`}
        ${event.note ? html`<span class="tiny muted">${event.note}</span>` : ''}
      </span>
    </li>`;
}

function lineupCard(scope, lineup, t) {
  const byId = new Map(scope.list('players').map((p) => [p.id, p]));
  const render = (ids) => ids.map((id) => {
    const p = byId.get(id);
    return p ? html`<li><span class="lineup__num">${p.shirtNumber}</span><span>${p.firstName} ${p.lastName}</span><span class="tiny muted">${p.position}</span></li>` : '';
  });
  return html`
    <div class="card">
      <div class="card__head"><h2>${t('match.lineup')}</h2></div>
      <div class="card__body">
        <p class="eyebrow">${t('match.starting_eleven')}</p>
        <ul class="lineup">${render(lineup.starting)}</ul>
        ${lineup.bench?.length ? html`
          <p class="eyebrow" style="margin-top:16px">${t('match.substitutes')}</p>
          <ul class="lineup">${render(lineup.bench)}</ul>` : ''}
      </div>
    </div>`;
}

function stateLabel(t, state) {
  const key = {
    scheduled: 'match.state_scheduled',
    squads_confirmed: 'match.state_squads',
    half_time: 'match.state_half_time',
    full_time: 'match.state_full_time',
    locked: 'match.state_final',
    postponed: 'match.state_postponed',
    abandoned: 'match.state_abandoned'
  }[state];
  return key ? t(key) : state;
}
