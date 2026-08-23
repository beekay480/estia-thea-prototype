/**
 * Shared render components.
 *
 * The sponsor unit lives here rather than in each view because ad decision,
 * viewability measurement and click tracking must behave identically on every
 * surface — that is what makes the delivery numbers on the sponsor report defensible.
 */

import { html, raw, escapeHtml, gradientFor, formatDate, formatMoney, formatNumber } from './dom.js';
import * as commercial from '../core/services/commercial.js';
import { clubResultFor, scoreline } from '../core/services/football.js';

export function crest(text, size = '') {
  return html`<div class="crest ${size}" aria-hidden="true">${text}</div>`;
}

export function pill(label, kind = '') {
  return html`<span class="pill ${kind ? `pill--${kind}` : ''}">${label}</span>`;
}

/**
 * A stat tile.
 *
 * `meter` is optional and only belongs where a real target exists — the gates in
 * section 10. It takes { value, target, lowerIsBetter, format } and draws the
 * distance to that target, with a tick marking the target itself.
 */
export function statCard(label, value, note = '', { meter = null } = {}) {
  return html`
    <div class="stat">
      <p class="stat__label">${label}</p>
      <div class="stat__value">${value}</div>
      ${note ? html`<p class="stat__note">${note}</p>` : ''}
      ${meter ? targetMeter(meter) : ''}
    </div>`;
}

export function targetMeter({ value, target, lowerIsBetter = false, ceiling = null, caption = null }) {
  if (value === null || value === undefined || !target) return '';
  const top = ceiling ?? Math.max(target, value) * (lowerIsBetter ? 1 : 1.05);
  const pct = (n) => Math.max(0, Math.min(100, (n / top) * 100));
  const met = lowerIsBetter ? value <= target : value >= target;
  // Just missing a gate is a different conversation from missing it badly.
  const near = lowerIsBetter ? value <= target * 1.2 : value >= target * 0.8;
  const state = met ? 'ok' : near ? 'warn' : 'bad';

  return html`
    <div class="meter">
      <div class="meter__track">
        <div class="meter__fill meter__fill--${state}" style="width:${pct(value).toFixed(1)}%"></div>
        <div class="meter__target" style="inset-inline-start:${pct(target).toFixed(1)}%"
             title="Target"></div>
      </div>
      ${caption ? html`<div class="meter__caption">${caption}</div>` : ''}
    </div>`;
}

export function emptyState(message) {
  return html`<div class="empty">${message}</div>`;
}

const SEVERITY_LABEL = { ok: 'Resolved', info: 'For information', warn: 'Needs attention', bad: 'Action required' };

export function notice(kind, title, body = null, { severity = false } = {}) {
  return html`
    <div class="notice notice--${kind}">
      <div>
        ${severity ? html`<span class="notice__severity">${SEVERITY_LABEL[kind] ?? kind}</span>` : ''}
        <strong>${title}</strong>
        ${body ? html`<div class="small">${body}</div>` : ''}
      </div>
    </div>`;
}

/**
 * Media block. Real assets are described by the media record; the demo renders a
 * deterministic gradient in their place, but the alt text, focal point and lazy
 * loading are the real ones the CMS captured.
 */
export function mediaBlock(asset, { className = '', seed = '', theme } = {}) {
  const background = gradientFor(seed || asset?.id || 'media', theme?.primary, theme?.secondary);
  const label = asset?.alt ?? '';
  return html`<div class="${className}" role="img" aria-label="${label}"
    style="background:${raw(escapeHtml(background))};background-position:${Math.round((asset?.focalPoint?.x ?? .5) * 100)}% ${Math.round((asset?.focalPoint?.y ?? .4) * 100)}%"></div>`;
}

/**
 * Sponsor placement.
 *
 * Returns markup plus the delivery decision. The caller mounts it and calls
 * `measure()` once the node is on screen, so an impression is only counted when
 * the unit was actually viewable — the definition the report depends on.
 */
export function sponsorSlot(scope, placementKey, sessionState, { variant = '', t = null } = {}) {
  const label = t ? t('common.sponsored') : 'Sponsored';
  const selection = commercial.selectCreative(scope, placementKey, sessionState);

  /*
   * An unfilled placement renders nothing.
   *
   * It previously showed "Sponsor inventory available — no campaign booked", which
   * is a sentence written for a commercial manager sitting on a supporter's page.
   * A fan should see the site, not a hole in it. The unfilled event is still
   * recorded, so fill rate and its reasons are unaffected — that diagnosis belongs
   * in the console, where it already is.
   */
  if (selection.unfilled) {
    commercial.recordUnfilled(scope, selection.placement?.id ?? 'unknown', selection.unfilled);
    return { markup: html``, measure: () => {} };
  }

  const { creative, campaign, placement } = selection;
  const markup = html`
    <a class="ad ${variant}" href="${creative.clickUrl}" target="_blank" rel="noopener noreferrer nofollow"
       data-action="sponsor-click" data-campaign="${campaign.id}" data-creative="${creative.id}" data-placement="${placement.id}"
       aria-label="${creative.alt}"
       style="background:${creative.background};color:${creative.foreground}">
      <span class="ad__label">${label}</span>
      <span class="ad__inner">
        <span class="ad__text" dir="auto">
          <span class="ad__headline">${creative.headline}</span>
          <span class="ad__body">${creative.body}</span>
        </span>
        <span class="ad__cta">${creative.callToAction}</span>
      </span>
    </a>`;

  return {
    markup,
    measure: () => commercial.recordImpression(scope, {
      campaignId: campaign.id, creativeId: creative.id, placementId: placement.id
    }, sessionState)
  };
}

function unfilledLabel(reason) {
  return {
    capped: 'current campaign has reached its cap',
    no_approved_creative: 'creative awaiting commercial approval',
    out_of_flight: 'no campaign in flight for this date',
    no_demand: 'no campaign booked',
    no_placement: 'placement not configured'
  }[reason] ?? reason;
}

/**
 * Observe sponsor units and count an impression when one becomes viewable
 * (≥50% visible for ≥1s). Falls back to counting on mount where
 * IntersectionObserver is unavailable, which matches the low-end Android target.
 */
export function observeSponsorUnits(root, measurements) {
  if (!measurements.length) return () => {};
  if (typeof IntersectionObserver === 'undefined') {
    measurements.forEach((m) => m.measure());
    return () => {};
  }
  const timers = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const index = Number(entry.target.dataset.adIndex);
      const measurement = measurements[index];
      if (!measurement || measurement.counted) continue;
      if (entry.intersectionRatio >= 0.5) {
        if (!timers.has(index)) {
          timers.set(index, setTimeout(() => {
            measurement.counted = true;
            measurement.measure();
            observer.unobserve(entry.target);
          }, 1000));
        }
      } else {
        clearTimeout(timers.get(index));
        timers.delete(index);
      }
    }
  }, { threshold: [0, 0.5, 1] });

  root.querySelectorAll('[data-ad-index]').forEach((node) => observer.observe(node));
  return () => {
    timers.forEach((t) => clearTimeout(t));
    observer.disconnect();
  };
}

// --------------------------------------------------------------- fixtures

export function fixtureRow(scope, fixture, { href = null, t = null } = {}) {
  const label = t ?? ((key) => DEFAULT_FIXTURE_LABELS[key] ?? key);
  const line = scoreline(scope, fixture);
  const played = ['locked', 'full_time'].includes(fixture.state);
  const live = ['live', 'half_time'].includes(fixture.state);
  const competition = fixture.competitionId ? scope.get('competitions', fixture.competitionId)?.name : null;
  const venue = fixture.venueId ? scope.get('venues', fixture.venueId)?.name : null;
  const tag = html`<a class="fixture" href="${href ?? '#'}">
      <span class="fixture__side">
        ${crest(fixture.homeAway === 'home' ? scope.tenant.crest : (line.opponent?.crest ?? 'OPP'), 'crest--sm')}
        <span class="fixture__name">${line.homeName}</span>
      </span>
      <span class="fixture__score">${played || live ? `${line.homeScore} – ${line.awayScore}` : timeOf(fixture, scope)}</span>
      <span class="fixture__side fixture__side--away">
        <span class="fixture__name">${line.awayName}</span>
        ${crest(fixture.homeAway === 'away' ? scope.tenant.crest : (line.opponent?.crest ?? 'OPP'), 'crest--sm')}
      </span>
      <span class="fixture__meta">
        ${live ? html`<span class="pill pill--live"><span class="live-dot"></span>${label('common.live')}</span>` : ''}
        ${fixture.state === 'locked' ? pill(
            label(clubResultFor(fixture) === 'W' ? 'common.win' : clubResultFor(fixture) === 'L' ? 'common.loss' : 'common.draw'),
            clubResultFor(fixture) === 'W' ? 'ok' : clubResultFor(fixture) === 'L' ? 'bad' : '') : ''}
        ${fixture.state === 'squads_confirmed' ? pill(label('match.state_squads'), 'info') : ''}
        <span>${formatDate(fixture.kickOff, { withTime: true, timezone: scope.tenant.timezone })}</span>
        ${competition ? html`<span>${competition}</span>` : ''}
        ${venue && fixture.homeAway === 'home' ? html`<span>${venue}</span>` : ''}
      </span>
    </a>`;
  return tag;
}

/** English labels for callers that render outside a localised club page (the console). */
const DEFAULT_FIXTURE_LABELS = {
  'common.live': 'Live', 'common.win': 'Win', 'common.loss': 'Loss', 'common.draw': 'Draw',
  'match.state_squads': 'Squads confirmed'
};

function timeOf(fixture, scope) {
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: scope.tenant.timezone })
      .format(new Date(fixture.kickOff));
  } catch {
    return '—';
  }
}

// --------------------------------------------------------------- articles

export function articleCard(scope, item, hrefBase) {
  const asset = item.heroAssetId ? scope.get('mediaAssets', item.heroAssetId) : null;
  return html`
    <a class="article-card" href="${hrefBase}/${item.slug}">
      ${mediaBlock(asset, { className: 'article-card__media', seed: item.id, theme: scope.tenant.theme })}
      <span class="article-card__body" dir="auto">
        <p class="eyebrow">${(item.tags ?? [])[0] ?? 'Club news'}</p>
        <h3>${item.title}</h3>
        <p>${item.standfirst}</p>
        <p class="tiny muted" style="margin-top:8px">${formatDate(item.publishedAt)}</p>
      </span>
    </a>`;
}

// ------------------------------------------------------------------ misc

export function money(minor, currency) {
  return formatMoney(minor, currency);
}

export function number(value) {
  return formatNumber(value);
}

export function bar(pct, kind = '') {
  const clamped = Math.max(0, Math.min(100, Math.round(pct ?? 0)));
  return html`<div class="bar"><div class="bar__fill ${kind ? `bar__fill--${kind}` : ''}" style="width:${clamped}%"></div></div>`;
}
