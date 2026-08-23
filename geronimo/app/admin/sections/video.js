/**
 * Video orchestration.
 *
 * Spec: "Embed approved providers, rights metadata and watch links; no owned
 * ingest/CDN/DRM in MVP", gated by "Territory, age, entitlement and blackout
 * metadata required; no stream displayed without rights evidence."
 *
 * The screen is built around the rights record rather than the video, because the
 * rights record is what decides whether anything plays. Each entry shows what is
 * still missing and how it currently resolves for a real viewer — so a club can see
 * that an incomplete record will not play, rather than discovering it on match day.
 */

import { html, raw, formatDate } from '../../dom.js';
import { pill, notice, emptyState, statCard } from '../../components.js';
import { pageHeader } from '../shell.js';
import { rightsState } from '../../core-imports.js';
import { providerOptions } from '../../../core/adapters/video.js';

export function videoSection(ctx, scope, tenant) {
  const embeds = scope.list('videoEmbeds');
  const providers = providerOptions();
  const states = embeds.map((embed) => ({ embed, state: rightsState(embed) }));
  const incomplete = states.filter((s) => !s.state.complete);

  return html`
    ${pageHeader('Video',
      'Approved provider embeds with a rights record. Geronimo funds no cameras, ingest, transcoding, CDN or DRM — that is an explicit non-goal.')}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Videos', String(embeds.length), `${providers.length} approved providers`)}
      ${statCard('Rights complete', String(embeds.length - incomplete.length), 'Can play where licensed')}
      ${statCard('Incomplete', String(incomplete.length), incomplete.length ? 'Will not play anywhere' : 'Nothing outstanding')}
    </div>

    ${incomplete.length
      ? notice('warn', `${incomplete.length} video${incomplete.length === 1 ? '' : 's'} cannot play`,
          'A video without complete rights evidence is refused at playback, on every surface. Add the missing detail below.')
      : ''}

    <div class="grid grid--main" style="margin-top:18px">
      <div class="stack">
        ${states.length ? states.map(({ embed, state }) => videoCard(ctx, scope, tenant, embed, state, providers)) : emptyState('No videos yet.')}
      </div>

      <form class="card" data-form="add-video">
        <div class="card__head"><h2>Add a video</h2></div>
        <div class="card__body">
          <div class="field">
            <label for="v-title">Title</label>
            <input id="v-title" name="title" required minlength="3" />
          </div>
          <div class="field">
            <label for="v-provider">Provider</label>
            <select id="v-provider" name="provider">
              ${providers.map((p) => html`<option value="${p.key}">${p.label}</option>`)}
            </select>
            <span class="field__hint">Only these providers are approved. Anything else is refused.</span>
          </div>
          <div class="field">
            <label for="v-ref">Watch link or video id</label>
            <input id="v-ref" name="providerRef" required placeholder="https://youtube.com/watch?v=… " />
            <span class="field__hint">Paste the full link — the id is taken from it.</span>
          </div>

          <fieldset class="fieldset">
            <legend>Rights record</legend>
            <div class="field">
              <label for="v-evidence">Evidence reference</label>
              <input id="v-evidence" name="evidenceRef" placeholder="RIGHTS-HC-2026-014" />
              <span class="field__hint">The contract or licence this is held under. Without it nothing plays.</span>
            </div>
            <div class="field">
              <label for="v-holder">Rights holder</label>
              <input id="v-holder" name="holder" placeholder="${tenant.name} media rights" />
            </div>
            <div class="field">
              <label for="v-terr">Licensed territories</label>
              <input id="v-terr" name="territories" placeholder="${tenant.territory}, WORLD" />
              <span class="field__hint">Two-letter codes, or WORLD. Comma separated.</span>
            </div>
            <div class="field">
              <label for="v-black">Blackout territories</label>
              <input id="v-black" name="blackoutTerritories" placeholder="Leave blank if none" />
            </div>
            <div class="grid grid--2">
              <div class="field">
                <label for="v-from">Available from</label>
                <input id="v-from" name="availableFrom" type="date" />
              </div>
              <div class="field">
                <label for="v-until">Available until</label>
                <input id="v-until" name="availableUntil" type="date" />
              </div>
              <div class="field">
                <label for="v-age">Minimum age</label>
                <input id="v-age" name="minimumAge" type="number" min="0" max="21" value="0" />
              </div>
              <div class="field">
                <label for="v-ent">Entitlement</label>
                <input id="v-ent" name="entitlement" placeholder="e.g. league_replay" />
              </div>
            </div>
          </fieldset>
        </div>
        <div class="card__foot row row--end"><button type="submit">Add video</button></div>
      </form>
    </div>`;
}

function videoCard(ctx, scope, tenant, embed, state, providers) {
  // How it resolves for a supporter in the club's own market, right now.
  const local = ctx.platform.providers.video.resolve(embed, {
    territory: tenant.territory, age: 30, entitlements: []
  });
  const providerLabel = providers.find((p) => p.key === embed.provider)?.label ?? embed.provider;

  return html`
    <div class="card">
      <div class="card__head">
        <h3>${embed.title}</h3>
        <span class="spacer"></span>
        ${state.complete ? pill('Rights complete', 'ok') : pill('Rights incomplete', 'warn')}
        ${pill(local.state, local.state === 'playable' ? 'ok' : local.state === 'restricted' ? 'warn' : 'bad')}
      </div>
      <div class="card__body stack">
        <p class="small muted" style="margin:0">
          ${providerLabel} · <span class="mono tiny">${embed.providerRef}</span>
        </p>

        ${state.complete
          ? ''
          : html`<div class="notice notice--warn">
              <div><strong>Missing: ${state.missing.join(', ')}.</strong>
              <div class="small">Until this is complete the video is refused at playback everywhere.</div></div>
            </div>`}

        <p class="small" style="margin:0">
          In ${tenant.territory} right now: <strong>${local.state}</strong>${local.reason ? ` — ${local.reason.replace(/_/g, ' ')}` : ''}.
        </p>

        ${state.rights ? html`
          <dl class="tiny muted" style="margin:0;display:grid;grid-template-columns:auto 1fr;gap:3px 10px">
            <dt>Evidence</dt><dd style="margin:0" class="mono">${state.rights.evidenceRef || '—'}</dd>
            <dt>Holder</dt><dd style="margin:0">${state.rights.holder || '—'}</dd>
            <dt>Territories</dt><dd style="margin:0">${state.rights.territories?.join(', ') || '—'}</dd>
            <dt>Blackout</dt><dd style="margin:0">${state.rights.blackoutTerritories?.join(', ') || 'none'}</dd>
            <dt>Window</dt><dd style="margin:0">${state.rights.availableFrom ? formatDate(state.rights.availableFrom) : '—'} → ${state.rights.availableUntil ? formatDate(state.rights.availableUntil) : '—'}</dd>
            <dt>Minimum age</dt><dd style="margin:0">${state.rights.minimumAge || 'none'}</dd>
            <dt>Entitlement</dt><dd style="margin:0">${state.rights.entitlement || 'none'}</dd>
          </dl>` : ''}

        <details>
          <summary class="small" style="cursor:pointer">Edit the rights record</summary>
          <form data-form="update-video-rights" class="stack" style="margin-top:12px">
            <input type="hidden" name="embedId" value="${embed.id}" />
            <div class="field"><label for="e-ev-${embed.id}">Evidence reference</label>
              <input id="e-ev-${embed.id}" name="evidenceRef" value="${state.rights?.evidenceRef ?? ''}" /></div>
            <div class="field"><label for="e-ho-${embed.id}">Rights holder</label>
              <input id="e-ho-${embed.id}" name="holder" value="${state.rights?.holder ?? ''}" /></div>
            <div class="field"><label for="e-te-${embed.id}">Licensed territories</label>
              <input id="e-te-${embed.id}" name="territories" value="${state.rights?.territories?.join(', ') ?? ''}" /></div>
            <div class="field"><label for="e-bl-${embed.id}">Blackout territories</label>
              <input id="e-bl-${embed.id}" name="blackoutTerritories" value="${state.rights?.blackoutTerritories?.join(', ') ?? ''}" /></div>
            <div class="grid grid--2">
              <div class="field"><label for="e-fr-${embed.id}">Available from</label>
                <input id="e-fr-${embed.id}" name="availableFrom" type="date" value="${state.rights?.availableFrom?.slice(0, 10) ?? ''}" /></div>
              <div class="field"><label for="e-un-${embed.id}">Available until</label>
                <input id="e-un-${embed.id}" name="availableUntil" type="date" value="${state.rights?.availableUntil?.slice(0, 10) ?? ''}" /></div>
              <div class="field"><label for="e-ag-${embed.id}">Minimum age</label>
                <input id="e-ag-${embed.id}" name="minimumAge" type="number" min="0" max="21" value="${state.rights?.minimumAge ?? 0}" /></div>
              <div class="field"><label for="e-en-${embed.id}">Entitlement</label>
                <input id="e-en-${embed.id}" name="entitlement" value="${state.rights?.entitlement ?? ''}" /></div>
            </div>
            <div class="row row--between">
              <button type="button" class="btn--subtle btn--sm" data-action="remove-video" data-id="${embed.id}">Remove video</button>
              <button type="submit" class="btn--sm">Save rights</button>
            </div>
          </form>
        </details>
      </div>
    </div>`;
}
