/**
 * Operations: onboarding, support, automation, feature flags, providers,
 * backup and restore, users and the audit trail.
 *
 * Automation is funded in Release 1 because it protects margin, so it is measured
 * the way a cost centre is measured: hours booked against hours displaced.
 */

import { html, raw, formatDate, formatNumber, relativeTime } from '../../dom.js';
import { pill, notice, emptyState, statCard, bar } from '../../components.js';
import { pageHeader } from '../shell.js';
import { flagList } from './site.js';
import { AUTOMATION_WORKFLOWS, economicsFor } from '../../../core/services/ops.js';
import { ROLES, permissionsFor, requiresMfa, PERMISSIONS } from '../../../core/rbac.js';
import { RESERVED_ENTITIES, DATA_OWNERSHIP, COLLECTIONS } from '../../../core/schema.js';

export function opsSection(ctx, scope, tenant, { query = {} } = {}) {
  const tab = query.tab ?? 'onboarding';
  const tabs = [
    ['onboarding', 'Onboarding'],
    ['support', 'Support'],
    ['automation', 'Automation'],
    ['flags', 'Feature flags'],
    ['providers', 'Providers'],
    ['data', 'Data & backup']
  ];

  return html`
    ${pageHeader('Operations',
      'Onboarding, support burden, automation, feature flags and the data controls behind the launch gates.')}

    <div class="tabs" role="tablist">
      ${tabs.map(([key, label]) => html`
        <button role="tab" aria-selected="${tab === key}" data-action="ops-tab" data-tab="${key}">${label}</button>`)}
    </div>

    ${tab === 'onboarding' ? onboardingTab(ctx, scope, tenant) : ''}
    ${tab === 'support' ? supportTab(ctx, scope, tenant) : ''}
    ${tab === 'automation' ? automationTab(ctx, scope, tenant) : ''}
    ${tab === 'flags' ? html`
      ${notice('info', 'Release 2 and 3 features are designed, not shipped.',
        'The schema reserves their entities so nothing needs migrating later, but each stays invisible until its gate passes. Non-goals are locked and cannot be enabled here.')}
      <div style="margin-top:16px">${flagList(ctx, tenant, scope.can('tenant.flags'))}</div>` : ''}
    ${tab === 'providers' ? providersTab(ctx) : ''}
    ${tab === 'data' ? dataTab(ctx, scope, tenant) : ''}`;
}

function onboardingTab(ctx, scope, tenant) {
  const tasks = scope.list('onboardingTasks');
  const done = tasks.filter((t) => t.state === 'done').length;
  return html`
    <div class="grid grid--main">
      <div class="card">
        <div class="card__head"><h2>Onboarding checklist</h2><span class="spacer"></span><span class="small muted">${done}/${tasks.length}</span></div>
        <div class="card__body stack">
          ${bar((done / Math.max(1, tasks.length)) * 100, done === tasks.length ? 'ok' : '')}
          ${tasks.map((task) => html`
            <div class="row row--between" style="padding:8px 0;border-bottom:1px solid var(--line)">
              <div style="min-width:0">
                <strong style="font-size:14px">${task.label}</strong>
                <div class="tiny muted">Owner: ${task.owner}${task.automatable ? ' · automatable' : ''}
                  ${task.completedAt ? ` · done ${formatDate(task.completedAt)}` : ''}</div>
              </div>
              ${task.state === 'done'
                ? pill('Done', 'ok')
                : html`<button class="btn--sm btn--subtle" data-action="complete-task" data-id="${task.id}">Mark done</button>`}
            </div>`)}
        </div>
      </div>
      <div class="card">
        <div class="card__head"><h2>Repeatability</h2></div>
        <div class="card__body">
          <p class="small muted" style="margin:0 0 10px">
            The repeatability gate asks whether the same playbook works for three clubs with minimal exceptions.
            This checklist is the playbook, and it is created identically for every tenant from the template.
          </p>
          <p class="small" style="margin:0">
            Bespoke modules on this club: <strong>${(tenant.bespokeModules ?? []).length}</strong>.
            Any number above zero is a change-order conversation, not a build task.
          </p>
        </div>
      </div>
    </div>`;
}

function supportTab(ctx, scope, tenant) {
  const log = scope.list('supportLog').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const tickets = scope.list('supportTickets').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const economics = economicsFor(ctx.platform.store, scope, tenant);
  const byCategory = {};
  for (const entry of log) byCategory[entry.category] = (byCategory[entry.category] ?? 0) + entry.hours;

  return html`
    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Support hours booked', formatNumber(economics.supportHours), 'Against this club')}
      ${statCard('Hours automated away', formatNumber(economics.automationHoursSaved), 'By CIRQ/Thriiv workflows')}
      ${statCard('Open tickets', formatNumber(tickets.filter((t) => t.state === 'open').length), `${tickets.length} in total`)}
      ${statCard('Gross margin', economics.grossMarginPct === null ? '—' : `${economics.grossMarginPct}%`, 'After support and infrastructure')}
    </div>

    <div class="grid grid--main">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Tickets</h2></div>
          <div class="card__body">
            ${tickets.length ? html`
              <table class="table--compact">
                <thead><tr><th>Subject</th><th>Severity</th><th>State</th><th></th></tr></thead>
                <tbody>
                  ${tickets.map((t) => html`
                    <tr>
                      <td>${t.subject}<div class="tiny muted">${formatDate(t.createdAt, { withTime: true })} · ${t.openedBy}</div></td>
                      <td>${pill(t.severity, t.severity === 'high' ? 'bad' : 'ghost')}</td>
                      <td>${t.state === 'open' ? pill('Open', 'warn') : pill('Resolved', 'ok')}</td>
                      <td class="num">${t.state === 'open'
                        ? html`<button class="btn--sm btn--subtle" data-action="resolve-ticket" data-id="${t.id}">Resolve</button>` : ''}</td>
                    </tr>`)}
                </tbody>
              </table>` : emptyState('No tickets.')}
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Booked labour</h2></div>
          <div class="card__body">
            ${log.length ? html`
              <table class="table--compact">
                <thead><tr><th>When</th><th>Category</th><th>Note</th><th class="num">Hours</th></tr></thead>
                <tbody>
                  ${log.map((e) => html`
                    <tr><td class="small">${formatDate(e.createdAt)}</td><td>${e.category}</td>
                      <td class="small muted">${e.note}</td><td class="num">${e.hours}</td></tr>`)}
                </tbody>
              </table>` : emptyState('No support hours booked.')}
          </div>
        </div>
      </div>

      <div class="stack">
        <form class="card" data-form="log-support">
          <div class="card__head"><h2>Book support hours</h2></div>
          <div class="card__body">
            <div class="field"><label for="sh-hours">Hours</label><input id="sh-hours" name="hours" type="number" step="0.25" min="0.25" value="0.5" required /></div>
            <div class="field">
              <label for="sh-cat">Category</label>
              <select id="sh-cat" name="category">
                ${['onboarding', 'matchday', 'content', 'commercial', 'technical', 'training'].map((c) => html`<option value="${c}">${c}</option>`)}
              </select>
            </div>
            <div class="field"><label for="sh-note">Note</label><input id="sh-note" name="note" /></div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Book</button></div>
        </form>

        <form class="card" data-form="open-ticket">
          <div class="card__head"><h2>Open a ticket</h2></div>
          <div class="card__body">
            <div class="field"><label for="tk-subject">Subject</label><input id="tk-subject" name="subject" required /></div>
            <div class="field"><label for="tk-body">Detail</label><textarea id="tk-body" name="body" style="min-height:70px"></textarea></div>
            <div class="field">
              <label for="tk-sev">Severity</label>
              <select id="tk-sev" name="severity"><option value="normal">Normal</option><option value="high">High</option></select>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Open ticket</button></div>
        </form>

        <div class="card">
          <div class="card__head"><h2>Hours by category</h2></div>
          <div class="card__body">
            ${Object.keys(byCategory).length ? html`
              <table class="table--compact"><tbody>
                ${Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([cat, hours]) => html`
                  <tr><td>${cat}</td><td class="num">${hours.toFixed(2)}</td></tr>`)}
              </tbody></table>` : emptyState('Nothing booked yet.')}
          </div>
        </div>
      </div>
    </div>`;
}

function automationTab(ctx, scope, tenant) {
  const runs = scope.list('automationRuns').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const saved = runs.reduce((n, r) => n + (r.hoursSaved ?? 0), 0);
  const noOps = runs.filter((r) => r.state === 'no_op').length;

  return html`
    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Automation runs', formatNumber(runs.length), `${formatNumber(noOps)} found nothing to do`)}
      ${statCard('Hours displaced', formatNumber(Number(saved.toFixed(2))), 'Booked from work actually done')}
      ${statCard('Workflows available', formatNumber(Object.keys(AUTOMATION_WORKFLOWS).length), 'CIRQ / Thriiv')}
    </div>

    ${notice('info', 'Hours are booked from what a run actually did.',
      'A workflow that finds nothing to do is recorded and books nothing. Support hours saved is one side of the margin gate, so an automation that credited itself for work it had not done would flatter exactly the number that gate exists to catch.')}

    <div class="grid grid--main" style="margin-top:16px">
      <div class="card">
        <div class="card__head"><h2>Workflows</h2></div>
        <div class="card__body stack">
          ${Object.entries(AUTOMATION_WORKFLOWS).map(([key, workflow]) => html`
            <div style="padding:12px 0;border-bottom:1px solid var(--line)">
              <div class="row row--between">
                <div style="min-width:0">
                  <strong style="font-size:14px">${workflow.label}</strong>
                  <div class="tiny muted">${workflow.description}</div>
                  <div class="tiny muted">${workflow.hoursPerUnit} h per ${workflow.unit} handled</div>
                </div>
                ${workflow.input ? '' : html`<button class="btn--sm btn--subtle" data-action="run-automation" data-workflow="${key}">Run now</button>`}
              </div>
              ${workflow.input ? html`
                <form data-form="run-automation-with-input" style="margin-top:10px">
                  <input type="hidden" name="workflow" value="${key}" />
                  <div class="field" style="margin-bottom:8px">
                    <label for="in-${key}">${workflow.inputLabel ?? 'Input'}</label>
                    <textarea id="in-${key}" name="${workflow.input}" class="mono" style="min-height:90px"
                      placeholder="Paste the calendar, or use Football → Import fixture calendar for a preview first."></textarea>
                  </div>
                  <button class="btn--sm btn--subtle" type="submit">Run now</button>
                </form>` : ''}
            </div>`)}
        </div>
      </div>
      <div class="card">
        <div class="card__head"><h2>Recent runs</h2></div>
        <div class="card__body">
          ${runs.length ? html`
            <ul class="audit-list">
              ${runs.slice(0, 16).map((r) => html`
                <li>
                  <span class="audit-list__action">${r.label}</span>
                  <span class="audit-list__meta">
                    ${relativeTime(r.createdAt, scope.clock.now())} ·
                    ${r.state === 'no_op'
                      ? 'nothing to do, 0 h'
                      : `${formatNumber(r.units)} ${r.unit}${r.units === 1 ? '' : 's'}, ${r.hoursSaved} h`}
                  </span>
                  ${r.summary ? html`<span class="audit-list__detail">${r.summary}</span>` : ''}
                </li>`)}
            </ul>` : emptyState('No automation has run for this club.')}
        </div>
      </div>
    </div>`;
}

function providersTab(ctx) {
  return html`
    ${notice('info', 'Every external dependency sits behind an adapter.',
      'Swapping a provider is a change in the registry, not a rewrite of the front end. That is the third-party-dependency protection in the risk register.')}
    <div class="card" style="margin-top:16px">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Capability</th><th>Adapter in use</th><th>Release</th></tr></thead>
          <tbody>
            ${ctx.platform.providerManifest().map((row) => html`
              <tr><td>${row.capability}</td><td class="mono">${row.adapter}</td><td>${row.release}</td></tr>`)}
          </tbody>
        </table>
      </div>
      <div class="card__foot tiny muted">
        In this prototype every adapter is a local mock so the build runs with no external service.
        A production deployment substitutes the real SDK behind the same interface.
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card__head"><h2>Email outbox</h2></div>
      <div class="card__body">
        ${ctx.platform.providers.email.outbox.length ? html`
          <table class="table--compact">
            <thead><tr><th>To</th><th>Subject</th><th>Kind</th><th>Sent</th></tr></thead>
            <tbody>
              ${ctx.platform.providers.email.outbox.slice(-12).reverse().map((m) => html`
                <tr><td class="mono tiny">${m.to}</td><td>${m.subject}</td><td>${m.kind}</td>
                  <td class="small">${formatDate(m.sentAt, { withTime: true })}</td></tr>`)}
            </tbody>
          </table>` : emptyState('Nothing sent yet.')}
      </div>
    </div>`;
}

function dataTab(ctx, scope, tenant) {
  const store = ctx.platform.store;
  const counts = Object.keys(COLLECTIONS).map((name) => {
    const tenantScoped = COLLECTIONS[name].tenantScoped;
    return { name, group: COLLECTIONS[name].group, tenantScoped, count: tenantScoped ? scope.list(name).length : store._collection(name).length };
  }).filter((row) => row.count > 0);

  return html`
    <div class="grid grid--main">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Backup and restore</h2></div>
          <div class="card__body stack">
            <p class="small muted" style="margin:0">
              The restore test is a launch gate. Export the platform state, then restore it to prove the
              path works before any club is taking real supporter data.
            </p>
            <div class="row">
              <button data-action="export-backup">Download backup</button>
              <label class="btn btn--subtle" for="restoreFile" style="cursor:pointer">Restore from file</label>
              <input id="restoreFile" type="file" accept="application/json" data-change="restore-backup" style="display:none" />
            </div>
            ${notice('warn', 'Reset the demo',
              'Rebuilds the three demo tenants from the seed. Everything created in this session is lost.')}
            <button class="btn--danger" data-action="reset-demo">Reset demo data</button>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Data ownership</h2></div>
          <div class="card__body">
            <p class="small muted" style="margin:0 0 12px">
              Section 7 requires contracts to distinguish these classes. The schema tags every collection so an
              export or a proposed data product can be checked against the rule.
            </p>
            <table class="table--compact">
              <thead><tr><th>Class</th><th>Collections</th></tr></thead>
              <tbody>
                ${Object.entries(DATA_OWNERSHIP).map(([cls, collections]) => html`
                  <tr>
                    <td><strong>${cls.replace(/_/g, ' ')}</strong></td>
                    <td class="tiny mono muted">${collections.join(', ')}</td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Rows held for this club</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <thead><tr><th>Collection</th><th>Scope</th><th class="num">Rows</th></tr></thead>
              <tbody>
                ${counts.map((row) => html`
                  <tr><td class="mono tiny">${row.name}</td>
                    <td>${row.tenantScoped ? pill('tenant', 'ok') : pill('platform', 'ghost')}</td>
                    <td class="num">${formatNumber(row.count)}</td></tr>`)}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Reserved for later releases</h2></div>
          <div class="card__body">
            <p class="small muted" style="margin:0 0 10px">
              Declared now so nothing needs migrating through live supporter and match data later. None of it is built.
            </p>
            <table class="table--compact">
              <tbody>
                ${RESERVED_ENTITIES.map((entity) => html`
                  <tr>
                    <td><strong>${entity.entity}</strong><div class="tiny muted">${entity.note}</div></td>
                    <td class="num">${entity.flag ? pill(entity.flag, 'ghost') : pill('contract gate', 'ghost')}</td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>`;
}

// ------------------------------------------------------------ users & audit

export function usersSection(ctx, scope, tenant) {
  const users = scope.list('users');
  return html`
    ${pageHeader('Users & roles',
      'Least privilege in practice: publish, match scoring, finance, user administration and export are separate permissions.')}

    <div class="grid grid--main">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Users at ${tenant.shortName}</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Role</th><th>MFA</th><th>State</th><th></th></tr></thead>
              <tbody>
                ${users.map((user) => html`
                  <tr>
                    <td>${user.name}<div class="tiny muted mono">${user.email}</div></td>
                    <td>${ROLES[user.role]?.label ?? user.role}</td>
                    <td>${requiresMfa(user.role) ? (user.mfaEnrolled ? pill('Enrolled', 'ok') : pill('Required, not enrolled', 'bad')) : pill('Not required', 'ghost')}</td>
                    <td>${user.state === 'active' ? pill('Active', 'ok') : pill(user.state, 'ghost')}</td>
                    <td class="num">
                      <button class="btn--sm btn--subtle" data-action="toggle-user" data-id="${user.id}">
                        ${user.state === 'active' ? 'Suspend' : 'Reactivate'}</button>
                    </td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
        </div>

        <form class="card" data-form="invite-user">
          <div class="card__head"><h2>Invite a user</h2></div>
          <div class="card__body grid grid--2">
            <div class="field"><label for="u-name">Name</label><input id="u-name" name="name" required /></div>
            <div class="field"><label for="u-email">Email</label><input id="u-email" name="email" type="email" required /></div>
            <div class="field" style="grid-column:1/-1">
              <label for="u-role">Role</label>
              <select id="u-role" name="role">
                ${Object.entries(ROLES).filter(([key]) => key !== 'super_admin').map(([key, def]) =>
                  html`<option value="${key}">${def.label}${def.mfa ? ' — MFA required' : ''}</option>`)}
              </select>
            </div>
          </div>
          <div class="card__foot row row--end"><button type="submit">Send invitation</button></div>
        </form>
      </div>

      <div class="card">
        <div class="card__head"><h2>Permission matrix</h2></div>
        <div class="table-wrap">
          <table class="table--compact">
            <thead>
              <tr><th>Permission</th>${Object.entries(ROLES).map(([key, def]) => html`<th title="${def.label}">${def.label.split(' ').map((w) => w[0]).join('')}</th>`)}</tr>
            </thead>
            <tbody>
              ${Object.entries(PERMISSIONS).map(([permission, description]) => html`
                <tr>
                  <td><span class="mono tiny">${permission}</span><div class="tiny muted">${description}</div></td>
                  ${Object.keys(ROLES).map((role) => html`<td>${permissionsFor(role).includes(permission) ? '✓' : ''}</td>`)}
                </tr>`)}
            </tbody>
          </table>
        </div>
        <div class="card__foot tiny muted">
          Columns, in order: ${Object.values(ROLES).map((r) => r.label).join(', ')}.
        </div>
      </div>
    </div>`;
}

export function auditSection(ctx, scope, tenant, { query = {} } = {}) {
  const filter = (query.q ?? '').toLowerCase();
  const all = scope.list('auditEvents').sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const events = filter
    ? all.filter((e) => e.action.toLowerCase().includes(filter) || JSON.stringify(e.detail).toLowerCase().includes(filter))
    : all;

  const actions = {};
  for (const event of all) actions[event.action] = (actions[event.action] ?? 0) + 1;

  return html`
    ${pageHeader('Audit trail',
      `Every privileged action on ${tenant.name}. Publishing, match scoring, finance and user administration are all covered, and the trail is tenant-scoped like everything else.`)}

    <div class="grid grid--main">
      <div class="card">
        <div class="card__head">
          <h2>Events</h2><span class="spacer"></span>
          <form data-form="filter-audit" class="row" style="gap:6px">
            <input name="q" value="${query.q ?? ''}" placeholder="Filter actions…" style="min-height:34px;font-size:13px;width:180px" />
            <button class="btn--sm btn--subtle" type="submit">Filter</button>
          </form>
        </div>
        <div class="card__body">
          ${events.length ? html`
            <ul class="audit-list">
              ${events.slice(0, 120).map((event) => html`
                <li>
                  <span class="audit-list__action">${event.action}</span>
                  <span class="audit-list__meta">
                    ${formatDate(event.at, { withTime: true })} ·
                    ${event.actorEmail ?? event.actorRole}${event.onBehalfOfPlatform ? ' (platform)' : ''}
                  </span>
                  <span class="audit-list__detail">${JSON.stringify(event.detail)}</span>
                </li>`)}
            </ul>
            ${events.length > 120 ? html`<p class="tiny muted">Showing the most recent 120 of ${formatNumber(events.length)}.</p>` : ''}`
            : emptyState('No audit events match that filter.')}
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h2>By action</h2></div>
        <div class="card__body">
          <table class="table--compact">
            <tbody>
              ${Object.entries(actions).sort((a, b) => b[1] - a[1]).map(([action, count]) => html`
                <tr><td class="mono tiny">${action}</td><td class="num">${formatNumber(count)}</td></tr>`)}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}
