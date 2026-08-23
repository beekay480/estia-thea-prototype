# Data model

Companion to *Development Build Specification v2.3*, section 7. The authoritative
declaration is `geronimo/core/schema.js`; this explains the choices that are not
obvious from the code.

## Scoping

Every collection is declared `tenantScoped: true` or `false`. Tenant-scoped rows carry
`tenantId` and are unreachable outside their tenant — enforced by the store, not by
convention (see ARCHITECTURE.md §3).

Four collections are deliberately **not** tenant-scoped:

- `organisations`, `tenants`, `subscriptionPlans` — the tenant directory itself.
- `fanIdentities` — **a person, not a membership.** A supporter verifies an email
  once; following, consent, preferences and suppression are all per club. Making the
  identity per-club would duplicate the person; making the *relationship* global would
  build the continental fan graph that section 7 says needs a legal basis and a
  contract first. The split is the point.

## Release 1 entities

| Group | Collections |
|---|---|
| Tenancy | `organisations`, `tenants` (club + brand + domain), `subscriptionPlans`, `users` |
| Football | `teams`, `seasons`, `competitions`, `venues`, `opponents`, `players`, `staff`, `fixtures` (fixture + match + result), `lineups`, `matchEvents` |
| Content | `contentItems` (item + page + publication), `mediaAssets`, `galleries`, `videoEmbeds`, `tags` |
| Audience | `fanIdentities`, `clubFollows`, `preferences`, `consentEvents`, `suppressions`, `notificationEvents`, `dataRequests` |
| Commercial | `sponsors`, `inventoryPlacements`, `campaigns`, `creatives`, `deliveryEvents`, `revenueShareLedger` |
| Commerce | `products`, `variants`, `inventorySources`, `carts`, `orders` (order + payment state + fulfilment state), `refunds`, `feeLedger` |
| Governance | `auditEvents`, `analyticsEvents`, `moderationCases`, `onboardingTasks`, `supportTickets`, `supportLog`, `automationRuns`, `integrationCredentialRefs` |

## Modelling decisions worth stating

**Consent is an event log, not a flag.** `consentEvents` is append-only; current state
is a fold over the log. Withdrawal has to be provable after the fact, which a mutable
boolean cannot do.

**Fixture, match and result are one row.** They share a lifecycle
(`scheduled → squads_confirmed → live → half_time → full_time → locked`) and splitting
them would mean a three-way join on the hottest read path in the product. `corrections`
is an array on the row, so a locked result carries its own amendment history.

**The order holds three states, not one.** `state`, `paymentState` and
`fulfilmentState` move independently: a paid order can be unfulfilled, a refunded one
is still shipped. Collapsing them into one enum is how order and payment stop
reconciling.

**Delivery is events, not counters.** `deliveryEvents` holds one row per impression
and click. A counter would be cheaper, but the sponsor report needs to be sliceable by
placement and by day, and an incremented integer cannot be audited.

**`analyticsEvents` and `auditEvents` are separate.** They answer different questions
— *what happened in the product* versus *who did what with authority* — have different
retention needs, and different audiences.

## Reserved for later releases

Declared in `RESERVED_ENTITIES`, built by nobody:

| Entity | For | Gate |
|---|---|---|
| `Portfolio` | League/federation parent for multi-club licences | `league_data_products` |
| `PlayerPassport` | Verification, contract metadata, performance/media links | `player_passport` |
| `GeneratedSummary` | AI recap provenance, translation variants, generated-summary audit | `ai_match_intelligence` |
| `FanWallet` | Loyalty ledger, cross-brand redemption | `fan_wallet` |
| `Membership` | Club memberships and premium entitlements | `fan_memberships` |
| `MarketplaceListing` | Sponsor marketplace, benchmarked ROI | `sponsor_intelligence` |
| `SettlementBatch` | Cross-club marketplace | merchant-of-record, tax and settlement approval |
| `CountryLaunchAssessment` | Per-market compliance artefacts | contract/legal gate |

Declaring them costs a design conversation now. Discovering them later would mean
migrating through live supporter and match data.

## Data ownership

`DATA_OWNERSHIP` tags each collection with the class section 7 requires contracts to
distinguish:

| Class | Meaning |
|---|---|
| `club_owned` | Content, media, squad, fixtures, match events — the club's marks and material |
| `fan_personal` | Identity, follows, consent, preferences, notifications, orders — **the club is controller, Geronimo is processor** |
| `geronimo_telemetry` | Analytics, audit, support and automation records — platform operating data |
| `third_party` | Sponsors, creative, inventory sources, competitions, opponents, venues |

The rule this encodes: Geronimo does not claim ownership of supporter data. Any future
data product must be built from aggregated or de-identified material with a
jurisdiction-specific legal basis. A test asserts every collection is either classified
or on an explicit list of club-agnostic configuration tables.
