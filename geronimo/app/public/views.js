/**
 * Public club views.
 *
 * Each view returns `{ markup, ads, title, description }`. `ads` are sponsor slot
 * measurements the shell mounts and observes, so impression counting is identical
 * everywhere and no view can accidentally invent its own counting rule.
 */

import { html, raw, formatDate, formatNumber, relativeTime } from '../dom.js';
import { articleCard, fixtureRow, mediaBlock, sponsorSlot, crest, pill, emptyState, notice, money } from '../components.js';
import { readingMinutes, sanitiseHtml } from '../core-imports.js';
import { upcomingFixtures, recentResults, liveFixture, clubResultFor, scoreline } from '../../core/services/football.js';
import { followerCount } from '../../core/services/audience.js';
import { variantsFor } from '../../core/services/commerce.js';

// ------------------------------------------------------------------- home

export function homeView(ctx, tenant, scope, visit) {
  const isEnabled = ctx.platform.flagFor(tenant);
  const base = `#/c/${tenant.slug}`;
  const ads = [];

  const articles = publishedArticles(scope);
  const lead = articles[0];
  const rest = articles.slice(1, 4);
  const live = liveFixture(scope);
  const next = upcomingFixtures(scope, 3);
  const results = recentResults(scope, 3);

  const heroAd = sponsorSlot(scope, 'home_hero', visit, { variant: 'ad--hero' });
  ads.push(heroAd);
  const leaderboard = sponsorSlot(scope, 'home_leaderboard', visit);
  ads.push(leaderboard);

  scope.track('page_view', { route: 'home', referrer: 'direct' });

  return {
    title: null,
    markup: html`
      <div class="stack">
        ${live ? liveStrip(scope, live, base) : ''}

        ${lead ? html`
          <a class="hero" href="${base}/news/${lead.slug}">
            ${mediaBlock(scope.get('mediaAssets', lead.heroAssetId), { className: 'hero__media', seed: lead.id, theme: tenant.theme })}
            <span class="hero__scrim"></span>
            <span class="hero__body">
              <p class="eyebrow">${(lead.tags ?? [])[0] ?? 'Club news'}</p>
              <h1>${lead.title}</h1>
              <p>${lead.standfirst}</p>
            </span>
          </a>` : emptyState('No published articles yet.')}

        <div data-ad-index="0">${heroAd.markup}</div>

        <div class="grid grid--main">
          <div class="stack">
            ${rest.length ? html`
              <div class="section-title"><h2>Latest news</h2><a href="${base}/news">All news</a></div>
              <div class="grid grid--3">${rest.map((item) => articleCard(scope, item, `${base}/news`))}</div>` : ''}
            <div data-ad-index="1">${leaderboard.markup}</div>
          </div>

          <div class="stack">
            ${isEnabled('match_centre') ? html`
              <div class="card">
                <div class="card__head"><h2>Next fixtures</h2></div>
                <div class="card__body stack">
                  ${next.length
                    ? next.map((f) => fixtureRow(scope, f, { href: `${base}/match/${f.id}` }))
                    : emptyState('No fixtures scheduled.')}
                </div>
                <div class="card__foot"><a class="small" href="${base}/fixtures">Full fixture list</a></div>
              </div>
              <div class="card">
                <div class="card__head"><h2>Recent results</h2></div>
                <div class="card__body stack">
                  ${results.length
                    ? results.map((f) => fixtureRow(scope, f, { href: `${base}/match/${f.id}` }))
                    : emptyState('No results yet this season.')}
                </div>
              </div>` : ''}

            ${isEnabled('fan_identity') ? html`
              <div class="card">
                <div class="card__head"><h2>Join the supporters list</h2></div>
                <div class="card__body stack">
                  <p class="small muted" style="margin:0">
                    ${formatNumber(followerCount(scope))} supporters follow ${tenant.shortName} for match alerts and club news.
                    You choose what you receive, and you can withdraw at any time.
                  </p>
                  <a class="btn btn--block" href="${base}/follow">Follow ${tenant.shortName}</a>
                </div>
              </div>` : ''}
          </div>
        </div>
      </div>`,
    ads
  };
}

function liveStrip(scope, fixture, base) {
  const line = scoreline(scope, fixture);
  return html`
    <a class="card" href="${base}/match/${fixture.id}" style="text-decoration:none;color:inherit;border-color:var(--bad)">
      <div class="card__body row row--between">
        <div class="row">
          <span class="pill pill--live"><span class="live-dot"></span>Live now</span>
          <strong>${line.homeName} ${line.homeScore} – ${line.awayScore} ${line.awayName}</strong>
        </div>
        <span class="small muted">Open match centre →</span>
      </div>
    </a>`;
}

// ------------------------------------------------------------------- news

export function newsView(ctx, tenant, scope, visit) {
  const base = `#/c/${tenant.slug}`;
  const articles = publishedArticles(scope);
  const ad = sponsorSlot(scope, 'article_inline', visit);
  scope.track('page_view', { route: 'news', referrer: 'internal' });

  return {
    title: 'News',
    description: `The latest news from ${tenant.name}.`,
    ads: [ad],
    markup: html`
      <div class="stack">
        <div class="section-title"><h2>Club news</h2><span class="small muted">${formatNumber(articles.length)} published</span></div>
        ${articles.length
          ? html`<div class="grid grid--3">${articles.map((item) => articleCard(scope, item, `${base}/news`))}</div>`
          : emptyState('No published articles yet.')}
        <div data-ad-index="0">${ad.markup}</div>
      </div>`
  };
}

export function articleView(ctx, tenant, scope, visit, slug) {
  const base = `#/c/${tenant.slug}`;
  const item = scope.find('contentItems', (c) => c.slug === slug && c.type === 'article' && c.state === 'published');
  if (!item) return notFound(tenant, 'That article is not available.');

  const asset = item.heroAssetId ? scope.get('mediaAssets', item.heroAssetId) : null;
  const ad = sponsorSlot(scope, 'article_inline', visit);
  const related = publishedArticles(scope).filter((c) => c.id !== item.id).slice(0, 3);

  scope.track('page_view', { route: `news/${slug}`, referrer: 'internal' });
  scope.track('article_view', { contentId: item.id, route: `news/${slug}` });

  return {
    title: item.title,
    description: item.standfirst,
    ads: [ad],
    markup: html`
      <article class="stack">
        <p class="eyebrow">${(item.tags ?? [])[0] ?? 'Club news'}</p>
        <h1 style="margin:0;font-size:clamp(22px,5vw,32px);line-height:1.2">${item.title}</h1>
        <p class="muted" style="margin:0;font-size:17px">${item.standfirst}</p>
        <p class="tiny muted" style="margin:0">
          ${item.authorName} · ${formatDate(item.publishedAt, { withTime: true, timezone: tenant.timezone })}
          · ${readingMinutes(item.body)} min read
        </p>
        ${asset ? html`
          <figure style="margin:0">
            ${mediaBlock(asset, { className: 'hero__media', seed: item.id, theme: tenant.theme })}
            <figcaption class="tiny muted" style="margin-top:6px">${asset.alt}${asset.credit ? ` — ${asset.credit}` : ''}</figcaption>
          </figure>` : ''}
        <div class="prose">${raw(sanitiseHtml(item.body))}</div>
        <div data-ad-index="0">${ad.markup}</div>
        ${(item.tags ?? []).length ? html`<div class="row">${item.tags.map((t) => pill(t))}</div>` : ''}
        ${related.length ? html`
          <div class="section-title"><h2>More from the club</h2></div>
          <div class="grid grid--3">${related.map((r) => articleCard(scope, r, `${base}/news`))}</div>` : ''}
      </article>`
  };
}

export function pageView(ctx, tenant, scope, visit, slug) {
  const item = scope.find('contentItems', (c) => c.slug === slug && c.type === 'page' && c.state === 'published');
  if (!item) return notFound(tenant, 'That page is not available.');
  scope.track('page_view', { route: `page/${slug}`, referrer: 'internal' });
  return {
    title: item.title,
    ads: [],
    markup: html`
      <article class="stack">
        <h1 style="margin:0">${item.title}</h1>
        <div class="prose">${raw(sanitiseHtml(item.body))}</div>
      </article>`
  };
}

// --------------------------------------------------------------- fixtures

export function fixturesView(ctx, tenant, scope, visit) {
  const base = `#/c/${tenant.slug}`;
  const ad = sponsorSlot(scope, 'match_sponsor', visit);
  const upcoming = scope.list('fixtures', (f) => Date.parse(f.kickOff) >= scope.clock.now())
    .sort((a, b) => Date.parse(a.kickOff) - Date.parse(b.kickOff));
  const played = scope.list('fixtures', (f) => Date.parse(f.kickOff) < scope.clock.now())
    .sort((a, b) => Date.parse(b.kickOff) - Date.parse(a.kickOff));
  const form = played.filter((f) => f.state === 'locked').slice(0, 5).map(clubResultFor);

  scope.track('page_view', { route: 'fixtures', referrer: 'internal' });

  return {
    title: 'Fixtures & results',
    ads: [ad],
    markup: html`
      <div class="stack">
        <div class="row row--between">
          <h1 style="margin:0;font-size:24px">Fixtures &amp; results</h1>
          ${form.length ? html`<div class="row" style="gap:4px">
            <span class="small muted">Form</span>
            ${form.map((r) => pill(r, r === 'W' ? 'ok' : r === 'L' ? 'bad' : ''))}
          </div>` : ''}
        </div>
        <div data-ad-index="0">${ad.markup}</div>
        <div class="section-title"><h2>Upcoming</h2></div>
        <div class="stack">
          ${upcoming.length ? upcoming.map((f) => fixtureRow(scope, f, { href: `${base}/match/${f.id}` })) : emptyState('No fixtures scheduled.')}
        </div>
        <div class="section-title"><h2>Results</h2></div>
        <div class="stack">
          ${played.length ? played.map((f) => fixtureRow(scope, f, { href: `${base}/match/${f.id}` })) : emptyState('No results yet.')}
        </div>
      </div>`
  };
}

// ------------------------------------------------------------------ squad

export function squadView(ctx, tenant, scope, visit) {
  const players = scope.list('players').sort((a, b) => a.shirtNumber - b.shirtNumber);
  const staff = scope.list('staff');
  const groups = [
    ['Goalkeepers', ['GK']],
    ['Defenders', ['RB', 'CB', 'LB']],
    ['Midfielders', ['CDM', 'CM', 'CAM']],
    ['Forwards', ['RW', 'LW', 'ST']]
  ];
  scope.track('page_view', { route: 'squad', referrer: 'internal' });

  return {
    title: 'Squad',
    ads: [],
    markup: html`
      <div class="stack">
        <h1 style="margin:0;font-size:24px">First team squad</h1>
        <p class="muted small" style="margin:0">${tenant.name} · 2026/27 season</p>
        <div class="grid grid--2">
          ${groups.map(([label, positions]) => {
            const group = players.filter((p) => positions.includes(p.position));
            return html`
              <div class="card">
                <div class="card__head"><h2>${label}</h2><span class="spacer"></span><span class="small muted">${group.length}</span></div>
                <div class="card__body">
                  <ul class="lineup">
                    ${group.map((p) => html`
                      <li>
                        <span class="lineup__num">${p.shirtNumber}</span>
                        <span>${p.firstName} ${p.lastName}<br><span class="tiny muted">${p.position} · ${p.nationality}</span></span>
                        <span class="tiny muted">${p.appearances} apps${p.goals ? ` · ${p.goals} goals` : ''}</span>
                      </li>`)}
                  </ul>
                </div>
              </div>`;
          })}
        </div>
        <div class="card">
          <div class="card__head"><h2>Coaching staff</h2></div>
          <div class="card__body">
            <ul class="lineup">
              ${staff.map((s) => html`<li><span class="lineup__num">—</span><span>${s.name}</span><span class="tiny muted">${s.role}</span></li>`)}
            </ul>
          </div>
        </div>
      </div>`
  };
}

// ------------------------------------------------------------------ video

export function videoView(ctx, tenant, scope, visit, query) {
  const isEnabled = ctx.platform.flagFor(tenant);
  if (!isEnabled('video_orchestration')) return notFound(tenant, 'Video is not enabled for this club.');

  // The viewer context the rights adapter checks against. In production this comes
  // from geo-IP, the fan's verified age and their entitlements.
  const viewer = {
    territory: query.territory ?? tenant.territory,
    age: Number(query.age ?? 30),
    entitlements: query.entitlement ? [query.entitlement] : []
  };
  const embeds = scope.list('videoEmbeds');
  scope.track('page_view', { route: 'video', referrer: 'internal' });

  return {
    title: 'Video',
    ads: [],
    markup: html`
      <div class="stack">
        <h1 style="margin:0;font-size:24px">Video</h1>
        ${notice('info', 'Rights are checked before a player is built.',
          `Viewing as territory ${viewer.territory}, age ${viewer.age}${viewer.entitlements.length ? `, entitlement ${viewer.entitlements[0]}` : ', no entitlement'}. Geronimo embeds approved providers only — there is no owned ingest, CDN or DRM in this release.`)}
        <form class="card" data-form="video-viewer">
          <div class="card__body row" style="gap:12px;align-items:flex-end">
            <div class="form-row" style="flex:1 1 140px">
              <label for="v-territory">Territory</label>
              <select id="v-territory" name="territory">
                ${['GH', 'KE', 'MA', 'NG', 'GB'].map((t) => html`<option value="${t}" ${raw(t === viewer.territory ? 'selected' : '')}>${t}</option>`)}
              </select>
            </div>
            <div class="form-row" style="flex:1 1 100px">
              <label for="v-age">Age</label>
              <input id="v-age" name="age" type="number" min="0" max="120" value="${viewer.age}" />
            </div>
            <div class="form-row" style="flex:1 1 160px">
              <label for="v-ent">Entitlement</label>
              <select id="v-ent" name="entitlement">
                <option value="">None</option>
                <option value="league_replay" ${raw(viewer.entitlements[0] === 'league_replay' ? 'selected' : '')}>league_replay</option>
              </select>
            </div>
            <button type="submit" class="btn--subtle">Re-check rights</button>
          </div>
        </form>
        <div class="grid grid--2">
          ${embeds.map((embed) => videoCard(ctx, tenant, embed, viewer))}
        </div>
      </div>`
  };
}

function videoCard(ctx, tenant, embed, viewer) {
  const resolution = ctx.platform.providers.video.resolve(embed, viewer);
  const rights = embed.rights;
  return html`
    <div class="card">
      <div class="card__head">
        <h3>${embed.title}</h3>
        <span class="spacer"></span>
        ${pill(resolution.state, resolution.state === 'playable' ? 'ok' : resolution.state === 'restricted' ? 'warn' : 'bad')}
      </div>
      <div class="card__body stack">
        ${resolution.state === 'playable'
          ? html`<div style="aspect-ratio:16/9;background:#000;border-radius:8px;display:grid;place-items:center;color:#94a3b8;font-size:13px;text-align:center;padding:12px">
              ${resolution.providerLabel} player would load here<br>
              <span class="mono tiny" style="opacity:.7;word-break:break-all">${resolution.embedUrl}</span>
            </div>`
          : html`<div style="aspect-ratio:16/9;background:var(--surface-3);border-radius:8px;display:grid;place-items:center;text-align:center;padding:16px">
              <div>
                <strong style="display:block">${restrictionTitle(resolution)}</strong>
                <span class="small muted">${restrictionDetail(resolution)}</span>
              </div>
            </div>`}
        <dl class="tiny muted" style="margin:0;display:grid;grid-template-columns:auto 1fr;gap:2px 10px">
          <dt>Rights evidence</dt><dd style="margin:0" class="mono">${rights?.evidenceRef ?? 'none on file'}</dd>
          <dt>Holder</dt><dd style="margin:0">${rights?.holder ?? '—'}</dd>
          <dt>Territories</dt><dd style="margin:0">${rights?.territories?.join(', ') ?? '—'}</dd>
          <dt>Window</dt><dd style="margin:0">${rights ? `${formatDate(rights.availableFrom)} → ${formatDate(rights.availableUntil)}` : '—'}</dd>
        </dl>
      </div>
    </div>`;
}

function restrictionTitle(resolution) {
  return {
    no_rights_evidence: 'No rights evidence on file',
    territory: 'Not available in your territory',
    blackout: 'Blacked out in your territory',
    age: 'Age restricted',
    entitlement: 'Entitlement required',
    window_closed: 'This video is no longer available',
    not_yet_available: 'Not yet available',
    provider_not_approved: 'Provider not approved',
    not_found: 'Video not found'
  }[resolution.reason] ?? 'Unavailable';
}

function restrictionDetail(resolution) {
  if (resolution.reason === 'no_rights_evidence') return 'Geronimo will not display a stream without a rights record. Add one in the admin console.';
  if (resolution.reason === 'entitlement') return `Requires the "${resolution.entitlement}" entitlement.`;
  if (resolution.reason === 'age') return `Minimum age ${resolution.minimumAge}.`;
  if (resolution.reason === 'territory') return `Rights do not cover ${resolution.territory}.`;
  if (resolution.reason === 'not_yet_available') return `Available from ${formatDate(resolution.availableFrom)}.`;
  return 'Check the rights record in the admin console.';
}

// ------------------------------------------------------------------ helpers

export function publishedArticles(scope) {
  return scope
    .list('contentItems', (c) => c.type === 'article' && c.state === 'published')
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export function notFound(tenant, message) {
  return {
    title: 'Not found',
    ads: [],
    markup: html`<div class="stack">${notice('warn', 'Not found', message)}<a class="btn btn--ghost" href="#/c/${tenant.slug}">Back to the club home page</a></div>`
  };
}
