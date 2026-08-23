/**
 * Admin console shell, sign-in and MFA.
 *
 * The navigation is built from the signed-in role's permissions, so an editor
 * literally cannot see the finance or user-admin sections. That is presentation;
 * the enforcement is in `assertCan` inside the services, and both are exercised
 * by the RBAC tests.
 */

import { html, raw } from '../dom.js';
import { pill } from '../components.js';
import { ROLES, permissionsFor, requiresMfa, isPlatformRole } from '../../core/rbac.js';

export const SECTIONS = [
  { key: 'overview', label: 'Overview', group: 'Club', permission: 'report.view' },
  { key: 'content', label: 'Content', group: 'Club', permission: 'content.draft' },
  { key: 'football', label: 'Football', group: 'Club', permission: 'squad.manage' },
  { key: 'video', label: 'Video', group: 'Club', permission: 'content.publish' },
  { key: 'matchday', label: 'Match day', group: 'Club', permission: 'match.score' },
  { key: 'fans', label: 'Supporters', group: 'Audience', permission: 'fan.view' },
  { key: 'sponsors', label: 'Sponsors', group: 'Commercial', permission: 'sponsor.manage' },
  { key: 'shop', label: 'Shop & orders', group: 'Commercial', permission: 'finance.view' },
  { key: 'analytics', label: 'Analytics', group: 'Commercial', permission: 'report.view' },
  { key: 'site', label: 'Site settings', group: 'Platform', permission: 'tenant.configure' },
  { key: 'users', label: 'Users & roles', group: 'Platform', permission: 'user.admin' },
  { key: 'ops', label: 'Operations', group: 'Platform', permission: 'ops.support' },
  { key: 'audit', label: 'Audit trail', group: 'Platform', permission: 'audit.view' },
  { key: 'network', label: 'Network', group: 'Platform', permission: 'platform.view' }
];

/** Demo identities. A real deployment authenticates against the identity provider. */
export const DEMO_USERS = [
  { role: 'super_admin', name: 'Ama Boateng', email: 'ama@geronimo.africa', tenantId: null, note: 'Geronimo platform. Can create tenants and see every club.' },
  { role: 'club_admin', name: 'Kwesi Owusu', email: 'kwesi@harbourcityfc.com', tenantSlug: 'harbour-city-fc', note: 'Runs one club end to end.' },
  { role: 'editor', name: 'Nana Adjei', email: 'nana@harbourcityfc.com', tenantSlug: 'harbour-city-fc', note: 'Content only. No finance, no user admin.' },
  { role: 'match_operator', name: 'Yaw Darko', email: 'yaw@harbourcityfc.com', tenantSlug: 'harbour-city-fc', note: 'Match day only.' },
  { role: 'commercial_manager', name: 'Zainab Ali', email: 'zainab@sablerovers.example', tenantSlug: 'sable-rovers', note: 'Sponsors, shop and reports.' },
  { role: 'analyst', name: 'Leila Haddad', email: 'leila@atlasunited.example', tenantSlug: 'atlas-united', note: 'Read and export only.' }
];

export function signInView(ctx, pendingMfa) {
  const store = ctx.platform.store;

  if (pendingMfa) {
    return html`
      <div style="max-width:460px;margin:56px auto;padding:0 16px">
        <div class="card">
          <div class="card__head"><h1 style="font-size:17px;margin:0">Second factor required</h1></div>
          <div class="card__body stack">
            <p class="small muted" style="margin:0">
              ${ROLES[pendingMfa.role].label} is a privileged role. Publishing, match scoring, finance,
              user administration and export each sit behind it, so it cannot be held on one factor.
            </p>
            <div class="notice notice--info">
              <div><strong>Code sent to ${pendingMfa.email}</strong>
              <div class="small">In this demo the code is shown here: ${pendingMfa.demoCode}</div></div>
            </div>
            <form data-form="verify-mfa">
              <div class="field">
                <label for="mfa">Six-digit code</label>
                <input id="mfa" name="code" inputmode="numeric" maxlength="6" required value="${pendingMfa.demoCode}" />
              </div>
              <button type="submit" class="btn--block">Verify and sign in</button>
            </form>
            <button class="btn--subtle btn--block" data-action="cancel-mfa">Choose a different user</button>
          </div>
        </div>
      </div>`;
  }

  return html`
    <div style="max-width:640px;margin:48px auto;padding:0 16px">
      <div class="stack">
        <div>
          <a class="platform-bar__brand" style="color:var(--ink);text-decoration:none" href="#/">GERONIMO<span style="color:var(--club-primary)">.AFRICA</span></a>
          <h1 style="margin:8px 0 4px;font-size:24px">Admin console</h1>
          <p class="muted small" style="margin:0">
            Choose a demo identity. Each role sees a different console and is refused
            different actions — that is the tenant-isolation and least-privilege gate in practice.
          </p>
        </div>
        <div class="stack">
          ${DEMO_USERS.map((user) => {
            const tenant = user.tenantSlug ? store.tenantBySlug(user.tenantSlug) : null;
            return html`
              <button class="card" style="text-align:left;display:block;width:100%;padding:0;background:var(--surface);color:inherit;border-color:var(--line)"
                      data-action="sign-in" data-role="${user.role}" data-email="${user.email}" data-tenant="${tenant?.id ?? ''}">
                <span class="card__body row row--between" style="width:100%">
                  <span style="min-width:0">
                    <strong style="display:block">${user.name}</strong>
                    <span class="small muted">${ROLES[user.role].label}${tenant ? ` · ${tenant.name}` : ' · platform-wide'}</span>
                    <span class="tiny muted" style="display:block;margin-top:4px">${user.note}</span>
                  </span>
                  <span class="row" style="gap:6px">
                    ${requiresMfa(user.role) ? pill('MFA', 'warn') : pill('single factor', 'ghost')}
                    ${pill(`${permissionsFor(user.role).length} permissions`, 'ghost')}
                  </span>
                </span>
              </button>`;
          })}
        </div>
        <a class="small muted" href="#/">← Back to the club directory</a>
      </div>
    </div>`;
}

export function adminShell(ctx, section, body) {
  const store = ctx.platform.store;
  const session = ctx.adminSession;
  const tenant = ctx.adminTenantId ? store.tenantById(ctx.adminTenantId) : null;
  const allowed = SECTIONS.filter((s) => can(session, s.permission, tenant));

  const groups = [];
  for (const item of allowed) {
    let group = groups.find((g) => g.name === item.group);
    if (!group) groups.push((group = { name: item.group, items: [] }));
    group.items.push(item);
  }

  const current = SECTIONS.find((s) => s.key === section);

  return html`
    <a class="skip-link" href="#adminMain">Skip to content</a>
    <div class="admin" data-nav="closed">
      <div class="admin__mobilebar">
        <a class="platform-bar__brand" href="#/" style="padding:0">G<span>.a</span></a>
        <span class="admin__mobilebar-title">
          <strong>${current?.label ?? 'Admin'}</strong>
          <span>${tenant?.name ?? ''}</span>
        </span>
        <button class="admin__menu-toggle" data-action="toggle-admin-nav"
                aria-expanded="false" aria-controls="adminNav">Menu</button>
      </div>
      <nav class="admin__sidebar" id="adminNav" aria-label="Admin sections">
        <a class="admin__brand" href="#/">Geronimo<span>.africa</span></a>

        ${isPlatformRole(session.role) ? html`
          <div class="admin__tenant">
            <label for="tenantPicker" style="color:#94a3b8;font-size:11px;text-transform:uppercase;letter-spacing:.07em">Acting on club</label>
            <select id="tenantPicker" data-change="switch-tenant">
              ${store.tenants().map((t) => html`<option value="${t.id}" ${raw(t.id === ctx.adminTenantId ? 'selected' : '')}>${t.name}</option>`)}
            </select>
          </div>` : html`
          <div class="admin__tenant">
            <strong style="color:#fff;display:block">${tenant?.name ?? '—'}</strong>
            <span class="tiny" style="color:#94a3b8">${tenant?.status === 'live' ? 'Live' : 'In onboarding'} · ${tenant?.country ?? ''}</span>
          </div>`}

        ${groups.map((group) => html`
          <div class="admin__nav-group">${group.name}</div>
          <div class="admin__nav">
            ${group.items.map((item) => html`
              <a href="#/admin/${item.key}" ${raw(item.key === section ? 'aria-current="page"' : '')}>${item.label}</a>`)}
          </div>`)}

        <div class="admin__user">
          <strong style="color:#fff;display:block">${session.name}</strong>
          <span style="color:#94a3b8">${ROLES[session.role].label}</span>
          <button class="btn--subtle btn--sm" style="margin-top:8px;width:100%" data-action="sign-out-admin">Sign out</button>
        </div>
      </nav>
      <div class="admin__main" id="adminMain">${body}</div>
    </div>`;
}

export function pageHeader(title, description, actions = null) {
  return html`
    <header class="admin__header">
      <div class="row row--between" style="align-items:flex-start">
        <div>
          <h1>${title}</h1>
          <p>${description}</p>
        </div>
        ${actions ? html`<div class="row">${actions}</div>` : ''}
      </div>
    </header>`;
}

export function forbidden(section) {
  return html`
    <div class="notice notice--warn">
      <div>
        <strong>Not available to this role.</strong>
        <div class="small">Your role has no permission covering “${section}”. Sign in as a different demo user to see it.</div>
      </div>
    </div>`;
}

function can(session, permission, tenant) {
  const def = ROLES[session.role];
  if (!def) return false;
  if (def.mfa && !session.mfaVerified) return false;
  if (!def.permissions.includes(permission)) return false;
  if (def.scope === 'tenant' && !session.tenantId) return false;
  return true;
}
