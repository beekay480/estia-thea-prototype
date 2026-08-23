/**
 * Roles, permissions and tenant scoping.
 *
 * Spec gate (section 8): "MFA, least privilege, separate permissions for publish,
 * match scoring, finance, user admin and export."
 *
 * Permissions are namespaced `<domain>.<action>`. They are deliberately separate
 * for publish / match scoring / finance / user admin / export so that one role
 * cannot quietly acquire another's authority.
 */

export const PERMISSIONS = {
  // Tenancy & platform
  'tenant.create': 'Create a new club tenant',
  'tenant.configure': 'Configure theme, navigation, domain and sponsor lock-ups',
  'tenant.flags': 'Change feature flags',
  'platform.view': 'View cross-tenant platform dashboards',

  // User administration (separate from everything else)
  'user.admin': 'Invite, suspend and re-role users',

  // Content
  'content.draft': 'Create and edit drafts',
  'content.publish': 'Publish, schedule, unpublish and archive content',

  // Football
  'match.score': 'Run a live match and record events',
  'match.lock': 'Approve and lock a final result',
  'match.correct': 'Correct a locked result',
  'squad.manage': 'Manage teams, players and staff',

  // Audience
  'fan.view': 'View fan records and consent state',
  'fan.datarequest': 'Action export and deletion requests',

  // Commercial
  'sponsor.manage': 'Manage sponsors, placements and campaigns',
  'creative.approve': 'Approve sponsor creative',

  // Commerce / finance
  'finance.view': 'View orders, fees and revenue share',
  'finance.manage': 'Refund, reconcile and adjust orders',
  'product.manage': 'Manage products, variants and inventory',

  // Reporting
  'report.view': 'View dashboards',
  'report.export': 'Export report data out of the platform',

  // Governance
  'audit.view': 'Read the audit trail',
  'ops.support': 'Use the support console and onboarding checklist'
};

/**
 * `scope: 'platform'` roles operate across tenants. `scope: 'tenant'` roles are
 * bound to exactly one tenant and may never read another tenant's data.
 * `mfa: true` marks a privileged role that must complete a second factor.
 */
export const ROLES = {
  super_admin: {
    label: 'Geronimo super admin',
    scope: 'platform',
    mfa: true,
    permissions: Object.keys(PERMISSIONS)
  },
  club_admin: {
    label: 'Club admin',
    scope: 'tenant',
    mfa: true,
    permissions: [
      'tenant.configure', 'user.admin',
      'content.draft', 'content.publish',
      'match.score', 'match.lock', 'squad.manage',
      'fan.view', 'fan.datarequest',
      'sponsor.manage', 'creative.approve',
      'finance.view', 'product.manage',
      'report.view', 'report.export',
      'audit.view', 'ops.support'
    ]
  },
  editor: {
    label: 'Editor',
    scope: 'tenant',
    mfa: false,
    permissions: ['content.draft', 'content.publish', 'report.view']
  },
  match_operator: {
    label: 'Match operator',
    scope: 'tenant',
    mfa: false,
    permissions: ['match.score', 'match.lock', 'squad.manage', 'report.view']
  },
  commercial_manager: {
    label: 'Commercial manager',
    scope: 'tenant',
    mfa: true,
    permissions: [
      'sponsor.manage', 'creative.approve',
      'product.manage', 'finance.view',
      'report.view', 'report.export'
    ]
  },
  analyst: {
    label: 'Analyst',
    scope: 'tenant',
    mfa: false,
    permissions: ['report.view', 'report.export', 'fan.view']
  }
};

export class AuthorizationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthorizationError';
    this.code = 'FORBIDDEN';
  }
}

export function roleDefinition(role) {
  return ROLES[role] || null;
}

export function permissionsFor(role) {
  return roleDefinition(role)?.permissions ?? [];
}

export function requiresMfa(role) {
  return Boolean(roleDefinition(role)?.mfa);
}

export function isPlatformRole(role) {
  return roleDefinition(role)?.scope === 'platform';
}

/**
 * A session is authorised only when all three hold:
 *   1. the role grants the permission,
 *   2. a privileged role has satisfied MFA,
 *   3. the session's tenant matches the tenant being acted on.
 *
 * Rule 3 is the tenant isolation gate. A tenant-scoped session carries its own
 * tenantId; the caller cannot supply one. See store.js.
 */
export function can(session, permission, tenantId = null) {
  if (!session || !session.role) return false;
  const def = roleDefinition(session.role);
  if (!def) return false;
  if (def.mfa && !session.mfaVerified) return false;
  if (!def.permissions.includes(permission)) return false;
  if (def.scope === 'tenant') {
    if (!session.tenantId) return false;
    if (tenantId && tenantId !== session.tenantId) return false;
  }
  return true;
}

export function assertCan(session, permission, tenantId = null) {
  if (!can(session, permission, tenantId)) {
    const who = session ? `${session.role}@${session.tenantId ?? 'platform'}` : 'anonymous';
    throw new AuthorizationError(`${who} is not permitted to ${permission}`);
  }
}
