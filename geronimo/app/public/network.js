/**
 * Network landing page.
 *
 * The club-first principle means this page is a directory, not a destination:
 * the value is in the club sites, and the network effect is a Release 3 story.
 */

import { html, setHtml, formatNumber } from '../dom.js';
import { crest, pill, statCard } from '../components.js';
import { applyTheme, applyMeta, applyLocale } from './shell.js';
import { SEED_SESSION } from '../../core/platform.js';
import { platformDashboard } from '../../core/services/analytics.js';

export function renderNetwork(ctx) {
  applyTheme(null);
  applyLocale('en');
  applyMeta(null, { title: null, description: 'The club operating system for African football.' });

  const store = ctx.platform.store;
  const dashboard = platformDashboard(store, SEED_SESSION);
  const live = store.tenants().filter((t) => t.status === 'live');
  const draft = store.tenants().filter((t) => t.status !== 'live');

  setHtml(ctx.root, html`
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="platform-bar">
      <div class="platform-bar__inner">
        <a class="platform-bar__brand" href="#/">Geronimo<span>.africa</span></a>
        <span class="platform-bar__env">Release 1A demo</span>
        <span class="platform-bar__spacer"></span>
        <a href="#/admin">Admin console</a>
      </div>
    </div>

    <div class="network-hero">
      <div class="network-hero__inner">
        <p class="eyebrow" style="color:var(--club-accent)">Development build v2.3 · Core MVP</p>
        <h1>The digital operating layer for African football clubs.</h1>
        <p>
          Official club site, match centre, supporter relationship, sponsor proof and a commerce rail —
          one standardised platform, configured per club without a code deployment.
        </p>
        <div class="row">
          ${live.map((t) => html`<a class="btn btn--onDark" href="#/c/${t.slug}">Open ${t.shortName}</a>`)}
          <a class="btn btn--onDark" href="#/admin">Admin console</a>
        </div>
      </div>
    </div>

    <main id="main">
      <div class="stack">
        <div class="stat-grid">
          ${statCard('Live club tenants', formatNumber(dashboard.liveClubs), `${store.tenants().length} configured`)}
          ${statCard('Supporters following', formatNumber(dashboard.totalFollowers), 'Verified, consented fan identities')}
          ${statCard('Sponsor impressions', formatNumber(dashboard.totalImpressions), 'Viewable, per the event dictionary')}
          ${statCard('Support hours saved', formatNumber(dashboard.totalHoursSaved), `Against ${formatNumber(dashboard.totalSupportHours)} booked`)}
        </div>

        <div class="section-title"><h2>Design-partner clubs</h2></div>
        <div class="grid grid--3">
          ${store.tenants().map((tenant) => html`
            <a class="club-tile" href="#/c/${tenant.slug}">
              <span class="crest" style="background:${tenant.theme.primary};color:${tenant.theme.onPrimary}">${tenant.crest}</span>
              <span class="club-tile__body">
                <h3>${tenant.name}</h3>
                <p>${tenant.country} · ${tenant.domain ?? tenant.subdomain}</p>
              </span>
              ${tenant.status === 'live' ? pill('Live', 'ok') : pill('In onboarding', 'warn')}
            </a>`)}
        </div>

        ${draft.length ? html`
          <p class="small muted" style="margin:0">
            ${draft.map((t) => t.shortName).join(', ')} ${draft.length === 1 ? 'is' : 'are'} still in onboarding —
            open the admin console to see the launch checklist blocking publication.
          </p>` : ''}

        <div class="section-title"><h2>What is in Release 1A</h2></div>
        <div class="grid grid--3">
          ${[
            ['Tenant & club site factory', 'Crest, colours, navigation, pages, domain and sponsor lock-ups, configured from admin with no code deployment.'],
            ['CMS & media', 'Draft, preview, schedule, publish, archive — with compressed media, mandatory alt text and a full transition log.'],
            ['Football & match centre', 'Squads, line-ups, live events, score and a locked result with an audited correction path.'],
            ['Fan identity & consent', 'Email one-time code, per-club following, granular consent, suppression, export and deletion.'],
            ['Sponsors & inventory', 'Placements, campaigns, creative approval, caps, viewable impressions and an exportable delivery report.'],
            ['Shop-light commerce', 'Club or partner fulfilment, hosted checkout, reconcilable order states and a visible platform fee.'],
            ['Analytics & event taxonomy', 'One shared event dictionary behind every dashboard figure, with a metric glossary.'],
            ['Operations & automation', 'Onboarding checklist, support console, feature flags, audit trail, backup and restore.'],
            ['Video orchestration', 'Approved provider embeds with territory, age, entitlement and blackout checks — no owned ingest or CDN.']
          ].map(([title, body]) => html`
            <div class="card"><div class="card__body">
              <h3 style="margin:0 0 6px;font-size:15px">${title}</h3>
              <p class="small muted" style="margin:0">${body}</p>
            </div></div>`)}
        </div>

        <div class="card">
          <div class="card__head"><h2>Deliberately not in this release</h2></div>
          <div class="card__body">
            <p class="small muted" style="margin:0 0 10px">
              These are designed into the schema and visible as feature flags, but they do not ship until their
              commercial gate passes. The non-goals below are locked and cannot be switched on from the console.
            </p>
            <div class="row">
              ${['AI match recaps', 'Player Passport', 'Fan wallet', 'Memberships', 'SMS/WhatsApp', 'Sponsor intelligence', 'League data products'].map((f) => pill(f, 'ghost'))}
              ${['Betting', 'Owned streaming', 'Native app'].map((f) => pill(`${f} — non-goal`, 'bad'))}
            </div>
          </div>
        </div>
      </div>
    </main>`);

  return () => {};
}
