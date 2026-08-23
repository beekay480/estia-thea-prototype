/**
 * Feature flags.
 *
 * Release 1A ships the Core MVP only. Release 2/3 pillars from section 16 of the
 * build specification are present in the schema and in this registry so the data
 * design is settled now, but they stay invisible until their commercial gate passes.
 *
 * `release` records which release the flag belongs to. `gate` records the pass
 * standard that must be met before the flag may be switched on for a tenant.
 */

export const FLAG_DEFINITIONS = [
  // --- Release 1A: on by default, part of the Core MVP ---
  { key: 'cms', release: '1A', default: true, label: 'CMS & media', gate: null },
  { key: 'match_centre', release: '1A', default: true, label: 'Football data & match centre', gate: null },
  { key: 'fan_identity', release: '1A', default: true, label: 'Fan identity, follow & consent', gate: null },
  { key: 'sponsors', release: '1A', default: true, label: 'Sponsors & inventory', gate: null },
  { key: 'shop_light', release: '1A', default: true, label: 'Shop-light commerce', gate: null },
  { key: 'video_orchestration', release: '1A', default: true, label: 'Video orchestration (embeds only)', gate: null },
  { key: 'analytics', release: '1A', default: true, label: 'Analytics & event taxonomy', gate: null },
  { key: 'automation', release: '1A', default: true, label: 'Operations & automation (CIRQ/Thriiv)', gate: null },

  // --- Release 2: designed, gated off ---
  { key: 'ai_match_intelligence', release: '2', default: false, label: 'AI match recaps & commentary assist',
    gate: 'Clean match event logs and a human approval workflow.' },
  { key: 'fan_memberships', release: '2', default: false, label: 'Fan memberships & premium content',
    gate: 'Repeat usage, payment costs and support/refund model proven.' },
  { key: 'low_bandwidth_reach', release: '2', default: false, label: 'SMS/USSD/WhatsApp reach',
    gate: 'Messaging economics and consent model proven in pilot market.' },
  { key: 'sponsor_intelligence', release: '2', default: false, label: 'Sponsor intelligence & ROI dashboard',
    gate: 'Proven inventory, demand and clean event attribution.' },

  // --- Release 2/3 and 3: designed, gated off ---
  { key: 'fan_wallet', release: '2/3', default: false, label: 'Fan wallet / portfolio loyalty',
    gate: 'Legal/tax/data basis, redemption economics and fraud controls.' },
  { key: 'player_passport', release: '3', default: false, label: 'Player passport (Scout.Africa)',
    gate: 'Player/club consent, data quality, Scout.Africa contract and privacy review.' },
  { key: 'league_data_products', release: '3', default: false, label: 'League/federation data products',
    gate: 'Data quality, aggregated/de-identified structure and paid licence demand.' },

  // --- Explicit non-goals. Present so that "why is this not here?" has an answer. ---
  { key: 'betting', release: 'non-goal', default: false, locked: true, label: 'Betting / odds / gambling advertising',
    gate: 'Non-goal. Requires an explicit written change to the non-goals after legal review.' },
  { key: 'owned_streaming', release: 'non-goal', default: false, locked: true, label: 'Owned ingest / transcode / CDN / DRM',
    gate: 'Non-goal. Requires a separate business case.' },
  { key: 'native_app', release: 'non-goal', default: false, locked: true, label: 'Native mobile app',
    gate: 'Non-goal. Requires proven repeat usage and push economics.' }
];

const BY_KEY = new Map(FLAG_DEFINITIONS.map((f) => [f.key, f]));

export function flagDefinition(key) {
  return BY_KEY.get(key) || null;
}

export function defaultFlags() {
  const out = {};
  for (const f of FLAG_DEFINITIONS) out[f.key] = f.default;
  return out;
}

/** A locked flag is a declared non-goal and can never be enabled from the console. */
export function isLocked(key) {
  return Boolean(BY_KEY.get(key)?.locked);
}

export class FeatureFlagError extends Error {}

/**
 * Resolve a flag for a tenant. Platform defaults are the floor; a tenant may
 * override, but never for a locked non-goal.
 */
export function isEnabled(key, tenant) {
  const def = BY_KEY.get(key);
  if (!def) throw new FeatureFlagError(`Unknown feature flag: ${key}`);
  if (def.locked) return false;
  const override = tenant?.featureFlags?.[key];
  return override === undefined ? def.default : Boolean(override);
}
