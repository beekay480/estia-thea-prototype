/**
 * Tenant & club site factory.
 *
 * Acceptance proof: "New demo club launched from admin; SSL works; mobile/desktop
 * pages pass responsive and SEO checks." Definition of Done: "A new club tenant can
 * be configured, branded, published and domain-secured without a code deployment."
 *
 * Everything a club needs to differ — crest, colours, navigation, pages, domain,
 * sponsor lock-ups — is tenant data, not code. There is no per-club branch here
 * and no hook for one; that is the margin protection in section 15 (bespoke creep).
 */

import { defaultFlags } from '../flags.js';
import { assertCan } from '../rbac.js';
import { ONBOARDING_TEMPLATE } from './ops.js';

export const CLUB_TEMPLATES = {
  standard: {
    label: 'Standard club',
    nav: [
      { label: 'Home', route: '' },
      { label: 'News', route: 'news' },
      { label: 'Fixtures', route: 'fixtures' },
      { label: 'Squad', route: 'squad' },
      { label: 'Shop', route: 'shop' }
    ],
    pages: [
      { slug: 'about', title: 'About the club' },
      { slug: 'contact', title: 'Contact & ticket office' }
    ]
  },
  academy: {
    label: 'Club + academy',
    nav: [
      { label: 'Home', route: '' },
      { label: 'News', route: 'news' },
      { label: 'Fixtures', route: 'fixtures' },
      { label: 'Squad', route: 'squad' },
      { label: 'Academy', route: 'page/academy' },
      { label: 'Shop', route: 'shop' }
    ],
    pages: [
      { slug: 'about', title: 'About the club' },
      { slug: 'academy', title: 'Academy pathway' },
      { slug: 'contact', title: 'Contact & ticket office' }
    ]
  }
};

export const DEFAULT_PLACEMENTS = [
  { key: 'home_hero', label: 'Home hero banner', surface: 'home', format: '16:5' },
  { key: 'home_leaderboard', label: 'Home leaderboard', surface: 'home', format: '8:1' },
  { key: 'article_inline', label: 'In-article unit', surface: 'article', format: '4:1' },
  { key: 'match_sponsor', label: 'Match centre sponsor', surface: 'match', format: '8:1' },
  { key: 'shop_banner', label: 'Shop banner', surface: 'shop', format: '8:1' }
];

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export function normaliseSlug(input) {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function validateTenantDraft(store, draft) {
  const errors = [];
  if (!draft.name || draft.name.trim().length < 2) errors.push('Club name is required.');
  const slug = normaliseSlug(draft.slug || draft.name);
  if (!SLUG_RE.test(slug)) errors.push('Slug must be 3–40 characters, lowercase letters, numbers and hyphens.');
  if (store.tenantBySlug(slug)) errors.push(`The slug "${slug}" is already taken.`);
  if (!draft.country) errors.push('Country is required — it selects the market launch checklist.');
  if (!draft.primaryColour) errors.push('Primary colour is required.');
  return { ok: errors.length === 0, errors, slug };
}

/**
 * Create a club tenant. Platform-only: onboarding a club is a Geronimo action,
 * and the club admin invited here inherits nothing beyond their own tenant.
 */
export function createTenant(store, session, draft) {
  assertCan(session, 'tenant.create');
  const { ok, errors, slug } = validateTenantDraft(store, draft);
  if (!ok) throw new Error(errors.join(' '));

  const template = CLUB_TEMPLATES[draft.template] ?? CLUB_TEMPLATES.standard;
  const tenantId = store.id('tenant');
  const tenant = {
    id: tenantId,
    slug,
    name: draft.name.trim(),
    shortName: draft.shortName?.trim() || draft.name.trim(),
    country: draft.country,
    territory: draft.territory ?? draft.country,
    currency: draft.currency ?? 'USD',
    locale: draft.locale ?? 'en',
    timezone: draft.timezone ?? 'UTC',
    plan: draft.plan ?? 'pilot_club',
    template: draft.template ?? 'standard',
    crest: draft.crest ?? initialsFor(draft.name),
    theme: {
      primary: draft.primaryColour,
      secondary: draft.secondaryColour ?? '#111827',
      onPrimary: contrastOn(draft.primaryColour),
      accent: draft.accentColour ?? draft.primaryColour
    },
    nav: structuredClone(template.nav),
    subdomain: `${slug}.geronimo.africa`,
    domain: draft.domain?.trim() || null,
    domainState: draft.domain ? 'pending_verification' : 'subdomain_only',
    tlsState: 'issued_for_subdomain',
    sponsorLockup: { label: draft.sponsorLockupLabel ?? null, sponsorId: null },
    featureFlags: { ...defaultFlags(), ...(draft.featureFlags ?? {}) },
    status: 'draft',
    seo: {
      title: `${draft.name.trim()} — Official Club Site`,
      description: `Official news, fixtures, results and match centre for ${draft.name.trim()}.`
    },
    createdAt: store.clock.iso()
  };
  store.tenants().push(tenant);

  // Everything below is created *through the tenant scope*, so it is stamped with
  // the new tenantId by the store rather than by this function.
  const scope = store.scoped(session, tenantId);
  for (const page of template.pages) {
    scope.insert('contentItems', {
      type: 'page',
      slug: page.slug,
      title: page.title,
      body: `<p>${page.title} content for ${tenant.name}. Replace this from the CMS.</p>`,
      state: 'draft',
      authorName: 'Onboarding template'
    });
  }
  for (const placement of DEFAULT_PLACEMENTS) {
    scope.insert('inventoryPlacements', { ...placement, active: true });
  }
  scope.insert('teams', { name: `${tenant.shortName} First Team`, kind: 'first_team' });
  for (const task of ONBOARDING_TEMPLATE) {
    scope.insert('onboardingTasks', { ...task, state: 'todo' });
  }

  scope.audit('tenant.created', { tenantId, slug, template: tenant.template, country: tenant.country });
  store.emitChange();
  return tenant;
}

export function configureTenant(store, session, tenantId, patch) {
  const scope = store.scoped(session, tenantId);
  scope.assert('tenant.configure');
  const tenant = store.tenantById(tenantId);
  if (!tenant) throw new Error('No such tenant');

  const before = { theme: { ...tenant.theme }, nav: tenant.nav.length, domain: tenant.domain };
  if (patch.theme) {
    Object.assign(tenant.theme, patch.theme);
    tenant.theme.onPrimary = contrastOn(tenant.theme.primary);
  }
  if (patch.nav) tenant.nav = patch.nav;
  if (patch.seo) Object.assign(tenant.seo, patch.seo);
  if (patch.sponsorLockup) tenant.sponsorLockup = { ...tenant.sponsorLockup, ...patch.sponsorLockup };
  if ('domain' in patch) {
    tenant.domain = patch.domain?.trim() || null;
    tenant.domainState = tenant.domain ? 'pending_verification' : 'subdomain_only';
    tenant.tlsState = tenant.domain ? 'awaiting_domain_verification' : 'issued_for_subdomain';
  }
  tenant.updatedAt = store.clock.iso();
  scope.audit('tenant.configured', { before, patch: Object.keys(patch) });
  store.emitChange();
  return tenant;
}

/**
 * Domain verification and certificate issue. Modelled rather than performed —
 * but the state machine is real, because "SSL works" is an acceptance proof and
 * a club must not be able to publish onto an unverified domain.
 */
export function verifyDomain(store, session, tenantId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('tenant.configure');
  const tenant = store.tenantById(tenantId);
  if (!tenant.domain) throw new Error('No custom domain configured');
  tenant.domainState = 'verified';
  tenant.tlsState = 'issued';
  tenant.tlsIssuedAt = store.clock.iso();
  scope.audit('tenant.domain_verified', { domain: tenant.domain });
  store.emitChange();
  return tenant;
}

/** Verify a custom domain when one is configured; a no-op on subdomain-only clubs. */
export function verifyDomainIfAny(store, session, tenantId) {
  const tenant = store.tenantById(tenantId);
  return tenant?.domain ? verifyDomain(store, session, tenantId) : tenant;
}

export function publishTenant(store, session, tenantId) {
  const scope = store.scoped(session, tenantId);
  scope.assert('tenant.configure');
  const tenant = store.tenantById(tenantId);
  const blockers = launchBlockers(store, scope, tenant);
  if (blockers.length) {
    const err = new Error('Launch blocked');
    err.blockers = blockers;
    throw err;
  }
  tenant.status = 'live';
  tenant.launchedAt = store.clock.iso();
  scope.audit('tenant.published', { slug: tenant.slug, domain: tenant.domain ?? tenant.subdomain });
  store.emitChange();
  return tenant;
}

/**
 * The launch checklist. Section 8 requires a market compliance review before
 * personal data is collected in a jurisdiction, so it is a hard blocker.
 */
export function launchBlockers(store, scope, tenant) {
  const blockers = [];
  const published = scope.list('contentItems', (c) => c.state === 'published');
  if (!published.length) blockers.push('Publish at least one article or page before going live.');
  if (!scope.list('fixtures').length) blockers.push('Load the fixture calendar before going live.');
  if (tenant.domain && tenant.domainState !== 'verified') {
    blockers.push(`Custom domain ${tenant.domain} is not verified — TLS cannot be issued.`);
  }
  if (!tenant.complianceReview?.completedAt) {
    blockers.push(`Complete the ${tenant.country} market launch checklist before collecting fan data.`);
  }
  const operator = scope.list('users', (u) => u.role === 'match_operator');
  if (!operator.length) blockers.push('Name a match operator — the operator-discipline gate depends on it.');
  return blockers;
}

export function completeComplianceReview(store, session, tenantId, details) {
  const scope = store.scoped(session, tenantId);
  scope.assert('tenant.configure');
  const tenant = store.tenantById(tenantId);
  tenant.complianceReview = {
    completedAt: store.clock.iso(),
    reviewer: session.email ?? session.role,
    lawfulBasis: details.lawfulBasis,
    dataResidency: details.dataResidency,
    minorsPolicy: details.minorsPolicy,
    notes: details.notes ?? ''
  };
  scope.audit('tenant.compliance_review_completed', { country: tenant.country, ...tenant.complianceReview });
  store.emitChange();
  return tenant;
}

export function setFeatureFlag(store, session, tenantId, key, value) {
  const scope = store.scoped(session, tenantId);
  scope.assert('tenant.flags');
  const tenant = store.tenantById(tenantId);
  tenant.featureFlags = { ...tenant.featureFlags, [key]: Boolean(value) };
  scope.audit('tenant.flag_changed', { key, value: Boolean(value) });
  store.emitChange();
  return tenant;
}

// ------------------------------------------------------------------ helpers

export function initialsFor(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/** WCAG-ish luminance pick so club colours never produce unreadable text. */
export function contrastOn(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#ffffff';
  const srgb = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
  return luminance > 0.45 ? '#0b1220' : '#ffffff';
}

export function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

/** Contrast ratio, used by the accessibility check in the ops console. */
export function contrastRatio(a, b) {
  const lum = (hex) => {
    const rgb = hexToRgb(hex) ?? [0, 0, 0];
    const s = rgb.map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
