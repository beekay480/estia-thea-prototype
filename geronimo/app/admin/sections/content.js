/**
 * CMS.
 *
 * Draft → scheduled → published → archived, with every transition audited and
 * `content.publish` separated from `content.draft`. An editor can write; only a
 * publisher can make it live.
 */

import { html, raw, formatDate, relativeTime } from '../../dom.js';
import { pill, notice, emptyState } from '../../components.js';
import { pageHeader } from '../shell.js';
import { readingMinutes, sanitiseHtml, stripTags } from '../../core-imports.js';

export function contentSection(ctx, scope, tenant, { id = null, query = {} } = {}) {
  if (id === 'new' || id) return editorView(ctx, scope, tenant, id);

  const items = scope.list('contentItems').sort((a, b) =>
    Date.parse(b.updatedAt ?? b.createdAt) - Date.parse(a.updatedAt ?? a.createdAt));
  const filter = query.state ?? 'all';
  const filtered = filter === 'all' ? items : items.filter((i) => i.state === filter);
  const counts = ['draft', 'scheduled', 'published', 'archived'].map((s) => [s, items.filter((i) => i.state === s).length]);
  const canPublish = scope.can('content.publish');

  return html`
    ${pageHeader('Content', 'Articles and pages for this club. Every state change is written to the audit trail.',
      html`<a class="btn" href="#/admin/content/new">New article</a>`)}

    <div class="tabs" role="tablist">
      <button role="tab" aria-selected="${filter === 'all'}" data-action="filter-content" data-state="all">All (${items.length})</button>
      ${counts.map(([state, count]) => html`
        <button role="tab" aria-selected="${filter === state}" data-action="filter-content" data-state="${state}">
          ${state[0].toUpperCase() + state.slice(1)} (${count})</button>`)}
    </div>

    ${filtered.length ? html`
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Type</th><th>State</th><th>Published</th><th>Last change</th><th></th></tr></thead>
            <tbody>
              ${filtered.map((item) => html`
                <tr>
                  <td><a href="#/admin/content/${item.id}"><strong>${item.title}</strong></a>
                    <div class="tiny muted">${stripTags(item.standfirst || item.body).trim().slice(0, 90)}…</div></td>
                  <td>${item.type}</td>
                  <td>${stateBadge(item)}</td>
                  <td class="small">${item.publishedAt ? formatDate(item.publishedAt) : '—'}</td>
                  <td class="small muted">${relativeTime(item.updatedAt ?? item.createdAt, scope.clock.now())}</td>
                  <td class="num">
                    <div class="row row--end" style="gap:6px">
                      ${item.state === 'published'
                        ? html`<a class="btn--subtle btn--sm btn" href="#/c/${tenant.slug}/${item.type === 'page' ? 'page' : 'news'}/${item.slug}" target="_blank" rel="noopener">View</a>`
                        : ''}
                      ${canPublish && item.state === 'draft'
                        ? html`<button class="btn--sm" data-action="publish-content" data-id="${item.id}">Publish</button>` : ''}
                      ${canPublish && item.state === 'published'
                        ? html`<button class="btn--subtle btn--sm" data-action="unpublish-content" data-id="${item.id}">Unpublish</button>` : ''}
                    </div>
                  </td>
                </tr>`)}
            </tbody>
          </table>
        </div>
      </div>` : emptyState('Nothing here yet.')}

    ${!canPublish ? html`<p class="small muted" style="margin-top:14px">
      Your role can draft and edit but not publish. Publishing is a separate permission so the audit trail
      can show who put something live.</p>` : ''}`;
}

function stateBadge(item) {
  if (item.state === 'published') return pill('Published', 'ok');
  if (item.state === 'scheduled') return html`${pill('Scheduled', 'info')}<div class="tiny muted">${formatDate(item.scheduledFor, { withTime: true })}</div>`;
  if (item.state === 'archived') return pill('Archived', 'ghost');
  return pill('Draft', 'warn');
}

function editorView(ctx, scope, tenant, id) {
  const isNew = id === 'new';
  const item = isNew ? null : scope.get('contentItems', id);
  if (!isNew && !item) return html`${notice('warn', 'Not found', 'That content item does not exist in this club.')}`;

  const canPublish = scope.can('content.publish');
  const assets = scope.list('mediaAssets');
  const embeds = scope.list('videoEmbeds');

  return html`
    ${pageHeader(isNew ? 'New article' : item.title,
      isNew ? 'Write, add media, preview on mobile, then schedule or publish.'
            : `${item.type} · ${item.state} · ${readingMinutes(item.body)} min read`,
      html`<a class="btn btn--ghost btn--sm" href="#/admin/content">Back to content</a>`)}

    <div class="grid grid--main">
      <form class="card" data-form="${isNew ? 'create-content' : 'update-content'}">
        ${isNew ? '' : html`<input type="hidden" name="id" value="${item.id}" />`}
        <div class="card__head"><h2>${isNew ? 'Draft' : 'Edit'}</h2></div>
        <div class="card__body">
          <div class="field">
            <label for="title">Title</label>
            <input id="title" name="title" required value="${item?.title ?? ''}" />
          </div>
          <div class="field">
            <label for="standfirst">Standfirst</label>
            <input id="standfirst" name="standfirst" value="${item?.standfirst ?? ''}" />
            <span class="field__hint">One sentence. Used on cards, in search results and in notifications.</span>
          </div>
          <div class="field">
            <label for="body">Body</label>
            <textarea id="body" name="body" required style="min-height:260px">${item?.body ?? '<p></p>'}</textarea>
            <span class="field__hint">
              Basic HTML. Anything outside the allow-list is stripped on save —
              scripts, iframes, styles and event handlers never reach the public page.
            </span>
          </div>
          <div class="grid grid--2">
            <div class="field">
              <label for="hero">Hero image</label>
              <select id="hero" name="heroAssetId">
                <option value="">None</option>
                ${assets.map((a) => html`<option value="${a.id}" ${raw(a.id === item?.heroAssetId ? 'selected' : '')}>${a.alt}</option>`)}
              </select>
            </div>
            <div class="field">
              <label for="video">Video embed</label>
              <select id="video" name="videoEmbedId">
                <option value="">None</option>
                ${embeds.map((e) => html`<option value="${e.id}" ${raw(e.id === item?.videoEmbedId ? 'selected' : '')}>${e.title}</option>`)}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="tags">Tags</label>
            <input id="tags" name="tags" value="${(item?.tags ?? []).join(', ')}" placeholder="team-news, matchday" />
          </div>
        </div>
        <div class="card__foot row row--between">
          <button type="button" class="btn--subtle" data-action="preview-mobile">Preview on mobile</button>
          <button type="submit">${isNew ? 'Save draft' : 'Save changes'}</button>
        </div>
      </form>

      <div class="stack">
        ${isNew ? '' : html`
          <div class="card">
            <div class="card__head"><h2>Publishing</h2><span class="spacer"></span>${stateBadge(item)}</div>
            <div class="card__body stack">
              ${canPublish ? html`
                ${item.state !== 'published' ? html`<button class="btn--block" data-action="publish-content" data-id="${item.id}">Publish now</button>` : ''}
                ${item.state === 'published' ? html`<button class="btn--subtle btn--block" data-action="unpublish-content" data-id="${item.id}">Unpublish (back to draft)</button>` : ''}
                ${['draft', 'scheduled'].includes(item.state) ? html`
                  <form data-form="schedule-content" class="stack">
                    <input type="hidden" name="id" value="${item.id}" />
                    <div class="field">
                      <label for="when">Schedule for</label>
                      <input id="when" name="scheduledFor" type="datetime-local" required />
                    </div>
                    <button type="submit" class="btn--subtle btn--block">Schedule</button>
                  </form>` : ''}
                ${item.state !== 'archived' ? html`<button class="btn--subtle btn--block" data-action="archive-content" data-id="${item.id}">Archive</button>` : ''}
              ` : notice('info', 'You cannot publish', 'Your role can draft and edit. Ask a club admin or editor with publish rights.')}
            </div>
          </div>

          <div class="card">
            <div class="card__head"><h2>Transition log</h2></div>
            <div class="card__body">
              <ul class="audit-list">
                ${(item.history ?? []).slice().reverse().map((h) => html`
                  <li><span class="audit-list__action">${h.state}</span>
                    <span class="audit-list__meta">${formatDate(h.at, { withTime: true })} · ${h.by}</span></li>`)}
              </ul>
            </div>
          </div>`}

        <div class="card">
          <div class="card__head"><h2>Media library</h2></div>
          <div class="card__body stack">
            <form data-form="add-media" class="stack">
              <div class="field">
                <label for="alt">Alt text</label>
                <input id="alt" name="alt" required minlength="4" placeholder="Supporters at the north stand" />
                <span class="field__hint">Required. An image with no alt text cannot be added.</span>
              </div>
              <div class="field">
                <label for="credit">Credit</label>
                <input id="credit" name="credit" placeholder="Club media" />
              </div>
              <button type="submit" class="btn--subtle btn--block">Add image</button>
            </form>
            <table class="table--compact">
              <thead><tr><th>Alt text</th><th class="num">Delivered</th></tr></thead>
              <tbody>
                ${assets.slice(-6).reverse().map((a) => html`
                  <tr><td>${a.alt}</td><td class="num">${Math.round(a.deliveredBytes / 1024)} KB</td></tr>`)}
              </tbody>
            </table>
            <p class="tiny muted" style="margin:0">
              Every image is resized to 320/640/1024/1600 WebP derivatives and lazy loaded — the low-bandwidth rule.
            </p>
          </div>
        </div>
      </div>
    </div>

    <dialog id="previewDialog">
      <div class="modal__head"><h2>Mobile preview — 360 × 640</h2></div>
      <div class="modal__body" style="background:var(--surface-3);display:grid;place-items:center;padding:20px">
        <div id="previewFrame" style="width:360px;max-width:100%;height:560px;overflow-y:auto;background:#fff;border-radius:12px;box-shadow:var(--shadow);padding:16px"></div>
      </div>
      <div class="modal__foot"><button class="btn--subtle" data-action="close-preview">Close</button></div>
    </dialog>`;
}

export function previewMarkup(tenant, { title, standfirst, body }) {
  return html`
    <p class="eyebrow">${tenant.shortName}</p>
    <h1 style="font-size:22px;line-height:1.25;margin:6px 0">${title || 'Untitled'}</h1>
    <p class="muted small">${standfirst || ''}</p>
    <div class="prose" style="font-size:15px">${raw(sanitiseHtml(body || ''))}</div>`;
}
