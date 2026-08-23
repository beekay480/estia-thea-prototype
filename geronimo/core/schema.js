/**
 * Data model.
 *
 * COLLECTIONS lists every Release 1 entity from section 7 of the specification.
 * `tenantScoped: true` means every row carries a tenantId and is unreachable
 * outside its own tenant — enforced in store.js, not by convention.
 *
 * RESERVED_ENTITIES records the Release 2/3 entities the schema must leave a clean
 * path for. They are declared, not created: shipping them now would inflate the MVP,
 * but discovering them later would force a migration through live fan and match data.
 */

export const COLLECTIONS = {
  // --- Tenancy ---
  organisations:        { group: 'tenancy', tenantScoped: false },
  tenants:              { group: 'tenancy', tenantScoped: false },   // Club/Tenant + Brand/Domain
  subscriptionPlans:    { group: 'tenancy', tenantScoped: false },
  users:                { group: 'tenancy', tenantScoped: true },

  // --- Football ---
  teams:                { group: 'football', tenantScoped: true },
  seasons:              { group: 'football', tenantScoped: true },
  competitions:         { group: 'football', tenantScoped: true },
  venues:               { group: 'football', tenantScoped: true },
  opponents:            { group: 'football', tenantScoped: true },
  players:              { group: 'football', tenantScoped: true },
  staff:                { group: 'football', tenantScoped: true },
  fixtures:             { group: 'football', tenantScoped: true },   // Fixture + Match + Result
  lineups:              { group: 'football', tenantScoped: true },
  matchEvents:          { group: 'football', tenantScoped: true },

  // --- Content / media ---
  contentItems:         { group: 'content', tenantScoped: true },    // ContentItem + Page + Publication
  mediaAssets:          { group: 'content', tenantScoped: true },
  galleries:            { group: 'content', tenantScoped: true },
  videoEmbeds:          { group: 'content', tenantScoped: true },
  tags:                 { group: 'content', tenantScoped: true },

  // --- Audience ---
  fanIdentities:        { group: 'audience', tenantScoped: false },  // a fan may follow many clubs
  clubFollows:          { group: 'audience', tenantScoped: true },
  preferences:          { group: 'audience', tenantScoped: true },
  consentEvents:        { group: 'audience', tenantScoped: true },
  suppressions:         { group: 'audience', tenantScoped: true },
  notificationEvents:   { group: 'audience', tenantScoped: true },
  dataRequests:         { group: 'audience', tenantScoped: true },

  // --- Commercial ---
  sponsors:             { group: 'commercial', tenantScoped: true },
  inventoryPlacements:  { group: 'commercial', tenantScoped: true },
  campaigns:            { group: 'commercial', tenantScoped: true },
  creatives:            { group: 'commercial', tenantScoped: true },
  deliveryEvents:       { group: 'commercial', tenantScoped: true },
  reports:              { group: 'commercial', tenantScoped: true },
  revenueShareLedger:   { group: 'commercial', tenantScoped: true },

  // --- Commerce ---
  products:             { group: 'commerce', tenantScoped: true },
  variants:             { group: 'commerce', tenantScoped: true },
  inventorySources:     { group: 'commerce', tenantScoped: true },
  carts:                { group: 'commerce', tenantScoped: true },
  orders:               { group: 'commerce', tenantScoped: true },   // Order + PaymentState + FulfilmentState
  refunds:              { group: 'commerce', tenantScoped: true },
  feeLedger:            { group: 'commerce', tenantScoped: true },

  // --- Governance & ops ---
  auditEvents:          { group: 'governance', tenantScoped: true },
  analyticsEvents:      { group: 'governance', tenantScoped: true },
  moderationCases:      { group: 'governance', tenantScoped: true },
  onboardingTasks:      { group: 'governance', tenantScoped: true },
  supportTickets:       { group: 'governance', tenantScoped: true },
  supportLog:           { group: 'governance', tenantScoped: true },
  automationRuns:       { group: 'governance', tenantScoped: true },
  integrationCredentialRefs: { group: 'governance', tenantScoped: false }
};

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);

/** Section 7, "Reserved future entities". Designed now, built after the gate. */
export const RESERVED_ENTITIES = [
  { group: 'tenancy', entity: 'Portfolio', note: 'League/federation parent for multi-club licences.', flag: 'league_data_products' },
  { group: 'football', entity: 'PlayerPassport', note: 'Verification status, contract metadata, performance/media links.', flag: 'player_passport' },
  { group: 'content', entity: 'GeneratedSummary', note: 'AI recap provenance, translation variants, generated-summary audit.', flag: 'ai_match_intelligence' },
  { group: 'audience', entity: 'FanWallet', note: 'Loyalty ledger and cross-brand redemption, after the legal/commercial gate.', flag: 'fan_wallet' },
  { group: 'audience', entity: 'Membership', note: 'Club memberships and premium entitlements.', flag: 'fan_memberships' },
  { group: 'commercial', entity: 'MarketplaceListing', note: 'Sponsor marketplace and benchmarked ROI dashboard.', flag: 'sponsor_intelligence' },
  { group: 'commerce', entity: 'SettlementBatch', note: 'Cross-club marketplace, after merchant-of-record, tax and settlement model approval.', flag: null },
  { group: 'governance', entity: 'CountryLaunchAssessment', note: 'Per-market compliance artefacts and rights/contract evidence.', flag: null }
];

/**
 * Data ownership classes (section 7, "Data ownership rule"). Every collection is
 * tagged so an export or a data-product proposal can be checked against the rule
 * that Geronimo does not claim ownership of supporter data.
 */
export const DATA_OWNERSHIP = {
  club_owned: ['contentItems', 'mediaAssets', 'galleries', 'videoEmbeds', 'teams', 'players', 'staff', 'fixtures', 'lineups', 'matchEvents'],
  fan_personal: ['fanIdentities', 'clubFollows', 'preferences', 'consentEvents', 'suppressions', 'notificationEvents', 'dataRequests', 'carts', 'orders'],
  geronimo_telemetry: ['analyticsEvents', 'auditEvents', 'supportLog', 'automationRuns', 'onboardingTasks', 'reports'],
  third_party: ['sponsors', 'creatives', 'inventorySources', 'competitions', 'opponents', 'venues']
};

/**
 * Short, readable id prefixes. Order and fixture ids are shown to operators and
 * supporters, so they should be legible rather than a truncation of the collection name.
 */
export const ID_PREFIX = {
  organisations: 'org', tenants: 'tenant', subscriptionPlans: 'plan', users: 'user',
  teams: 'team', seasons: 'season', competitions: 'comp', venues: 'venue', opponents: 'opp',
  players: 'player', staff: 'staff', fixtures: 'fix', lineups: 'lineup', matchEvents: 'mev',
  contentItems: 'post', mediaAssets: 'asset', galleries: 'gallery', videoEmbeds: 'video', tags: 'tag',
  fanIdentities: 'fan', clubFollows: 'follow', preferences: 'pref', consentEvents: 'consent',
  suppressions: 'stop', notificationEvents: 'notif', dataRequests: 'dsr',
  sponsors: 'sponsor', inventoryPlacements: 'slot', campaigns: 'camp', creatives: 'creative',
  deliveryEvents: 'delivery', reports: 'report', revenueShareLedger: 'revshare',
  products: 'product', variants: 'variant', inventorySources: 'source', carts: 'cart',
  orders: 'order', refunds: 'refund', feeLedger: 'fee',
  auditEvents: 'audit', analyticsEvents: 'ev', moderationCases: 'mod',
  onboardingTasks: 'task', supportTickets: 'ticket', supportLog: 'hours',
  automationRuns: 'run', integrationCredentialRefs: 'cred'
};

export function emptyDatabase() {
  const db = { _meta: { version: 1, createdAt: null } };
  for (const name of COLLECTION_NAMES) db[name] = [];
  return db;
}
