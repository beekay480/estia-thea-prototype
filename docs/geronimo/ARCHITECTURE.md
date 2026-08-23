# Geronimo.africa — Release 1A architecture

Companion to *Development Build Specification v2.3*. Section 12 (Definition of Ready)
requires the tenant model, isolation approach, storage and auth decisions to be
documented **before coding**. This records what was decided and, where a decision
constrains later releases, why.

---

## 1. What this build is

A working Release 1A Core MVP: three demo club tenants, the full public club site,
the admin console, and the platform rails underneath. Every epic in section 4 is
implemented, every explicit non-goal is absent and locked, and every Release 2/3
pillar is present in the schema and the flag registry but switched off behind its
commercial gate.

It runs as a zero-dependency static bundle. That is a deliberate choice for the
prototype, not a recommendation for production — see §7.

---

## 2. Layering

```
app/            Experience      public club sites + admin console (no business rules)
  ├ public/       club site views, per-tenant theming, sponsor slots
  └ admin/        console shell, sections, action handlers

core/services/  Application     tenancy, content, football, audience,
                                commercial, commerce, analytics, ops
                                — permission checks, validation, audit, analytics

core/           Platform        store (tenant isolation), rbac, flags, events,
                                realtime, schema

core/adapters/  Integrations    auth, email, messaging, payments, video, persistence
```

The rule that holds it together: **the experience layer never writes to the store
directly.** Every mutation goes through a service, which asserts a permission,
performs the write through a tenant-scoped handle, records an audit event and emits
an analytics event. An action in the console and a call from a future API client take
the identical path.

---

## 3. Tenancy and isolation

**Decision: shared schema, tenant-scoped access handle, no client-supplied tenant id.**

The specification's API requirement is that *"no endpoint may infer tenant from client
input alone"*. In this build that is structural rather than conventional:

- Every tenant-scoped collection carries `tenantId`, declared in `core/schema.js`.
- Application code cannot reach a collection except through
  `store.scoped(session)`, which resolves the tenant **from the session** and bakes
  it into the handle.
- `list()` filters by that tenant. `insert()` stamps that tenant, overwriting any
  `tenantId` the caller passed. `require()` **throws** on a foreign row rather than
  returning `null`, so a cross-tenant reference surfaces as an error, not a blank.
- A platform role must name the tenant it acts on; that choice is stamped on every
  audit event it writes (`onBehalfOfPlatform`).
- Exactly one function reads across tenants — `store.acrossTenants()` — and it
  requires both a platform-scoped role and `platform.view`.

Anonymous visitors get `store.publicScope(tenantId)`, which can read one tenant's
published surface and write only the rows a visitor legitimately creates (analytics,
delivery, cart, order, consent). One narrow exception is documented in the store:
`adjustStock()`, because checkout must reserve stock while a visitor must never be
able to edit the catalogue.

Nine tests in `tests/acceptance.test.js` under *tenant isolation* discharge the
section 8 gate, including the case where a supporter is deleted at one club and must
survive at another.

**Production equivalent:** Postgres with row-level security, the policy predicate
bound to a tenant claim in the request context. `TenantScope` is the shape that
policy should take; nothing in the services changes.

---

## 4. Identity, roles and MFA

Two separate populations, deliberately not unified:

| | Staff | Supporters |
|---|---|---|
| Where | Admin console | Club site |
| Method | Provider identity + MFA for privileged roles | Email one-time code, no password |
| Scope | One tenant (or platform) | Per club — following one club says nothing about another |

Six roles, with the permissions the specification insists stay separable —
`content.publish`, `match.score`, `match.lock`, `match.correct`, `finance.manage`,
`user.admin`, `report.export` — held apart rather than bundled. `match.lock` and
`match.correct` are distinct so that an operator can finalise a result but cannot
rewrite one after the fact.

MFA is not advisory: `can()` returns `false` for **every** permission on a privileged
role until `mfaVerified` is true. The console renders its navigation from the same
permission list the services enforce, so a role never sees a section it would be
refused from.

---

## 5. Real-time delivery

Two transports behind one bus (`core/realtime.js`):

- `PubSubTransport` — instant fan-out, standing in for a managed websocket service.
- `PollingTransport` — buffers and flushes on an interval, for networks that will not
  hold a socket.

`useTransport()` migrates live subscriptions across, so the match centre never learns
which one it is on. Every delivery calls `deliver()`, which stamps the
operator-to-supporter latency and writes a `match_event_delivered` event. **The p95
on the dashboard is measured from that stream** — it is not a target restated as a
number. The ops console can switch transports live to demonstrate graceful
degradation.

---

## 6. Adapters

| Capability | Interface | Release |
|---|---|---|
| Identity | `startChallenge` / `verifyChallenge` | 1A |
| Email | `send` | 1A |
| Payments | `createSession` / `confirm` / `refund` — **hosted only** | 1A |
| Video | `resolve(embed, viewer)` → playable / restricted / unavailable | 1A |
| SMS / WhatsApp | `send`, refuses while `low_bandwidth_reach` is off | 2 |
| Persistence | `load` / `save` / `clear` | 1A |

Two adapters carry a rule rather than just a call:

- **Payments** exposes no card field anywhere, and `assertNoCardData()` throws if a
  caller tries to pass one through. There is no code path in this repository that
  could store a PAN.
- **Video** is the single rights decision point. No rights record, wrong territory,
  under age, missing entitlement or a closed window all resolve to a restricted
  state, and the player is never constructed.

---

## 7. Storage, and what changes for production

The prototype persists to `localStorage` in the browser and to memory under Node,
behind `core/adapters/persistence.js`. Saves are **coalesced**: a single user action
can produce a dozen writes, and serialising the database once per write is O(rows)
each time — slow enough on a low-end Android to be felt. `Store.persist()` schedules
one save per task; `flush()` forces it before reading the database out.

For a production deployment the specification's own note applies: a Vercel/Next.js +
managed Postgres architecture must document tenant isolation, the RLS policy model,
file storage, auth, edge caching and server-side rendering before coding. The
mapping from this build is:

| Prototype | Production |
|---|---|
| `TenantScope` | Postgres RLS policy on a tenant claim |
| `LocalStoragePersistence` | Postgres + object storage for media |
| `analyticsEvents` rows | Append-only event store, warehoused as volume grows |
| Client-side rendering | Server-rendered public pages, CDN-cached, PWA shell |
| Mock adapters | Provider SDKs behind the same five interfaces |

The public club pages must be server-rendered in production. Mobile LCP ≤ 2.5s p75 on
representative African mobile networks is not reliably achievable by shipping the
application to the device first.

---

## 7a. Design system

One stylesheet, no per-club CSS — club identity arrives entirely through the
`--club-*` custom properties the tenant theme sets at runtime, which is what keeps
the site factory code-free.

Two treatments sit on the same tokens. The public club site is editorial; the
console is information design. Semantic colour is reserved for state and never
overlaps a club's accent, so severity cannot be read as branding.

Typefaces are embedded as woff2 data URIs rather than linked. Google Fonts would
have worked, but it puts a blocking third-party request in front of first paint on
the mobile networks section 14 sets an LCP target for, and it leaves the offline PWA
shell rendering in a fallback face. `build-fonts.mjs` fetches them once; the result
is committed, so a normal build needs no network.

Layout is written on logical properties throughout, so the whole interface mirrors
for Arabic from the `dir` attribute alone (§ localisation). The few genuinely
physical values — the device's safe-area insets — stay physical on purpose.

## 8. Security and privacy decisions

- **Sanitisation at the boundary.** Editor HTML is filtered against an allow-list on
  save (`sanitiseHtml`), not trusted at render. Scripts, iframes, styles, event
  handlers and `javascript:` URLs never reach a published page.
- **Escaping by default.** The `html` template tag escapes every interpolation;
  trusted fragments must be wrapped in `raw()` explicitly. Club content, sponsor copy
  and supporter-supplied strings are all escaped without anyone remembering to.
- **Consent as an append-only log.** `consentEvents` is folded to derive current
  state. Withdrawal has to be provable after the fact, so there is no boolean anyone
  could overwrite.
- **Withheld messages are logged.** Every notification blocked by consent,
  suppression, channel preference, the minors rule or a feature flag is recorded with
  its reason. "Suppression and withdrawal honoured" is a claim that needs evidence.
- **Minors.** Under 16 blocks commercial and profiling messages regardless of any
  consent recorded, at the send gate rather than in the UI.
- **Deletion versus record-keeping.** Erasure removes identifiers and follows;
  financial and consent records are pseudonymised rather than destroyed. The global
  identity is removed only when no other club still holds an active follow.
- **Betting is refused in code.** `createSponsor` throws on gambling categories, and
  the `betting`, `owned_streaming` and `native_app` flags are locked — a tenant
  override cannot enable them.

---

## 9. Feature flags and reserved schema

`core/flags.js` declares every Release 1A/2/3 feature and every explicit non-goal.
Non-1A flags ship `false` and carry the gate condition that would unlock them; a test
enforces both properties. `core/schema.js` declares `RESERVED_ENTITIES` — Player
Passport, Fan Wallet, Membership, generated-summary provenance, portfolio/league
parent, marketplace listing, settlement batch — so those areas have a clean path
without shipping anything. That is a design cost taken now to avoid migrating through
live supporter and match data later.

---

## 10. Known limits of this build

Stated plainly, because a prototype that hides its edges is worse than useless:

1. **Client-side rendering.** Real deployment server-renders public pages (§7).
2. **Simulated latency.** The p95 measurement is real, but the transport is
   in-process; it does not model network variance or pilot load. Load-testing match
   spikes remains a Phase 3 task.
3. **Mock providers.** No real email, SMS, payment or video provider is contacted.
4. **Media as gradients.** Compression, derivatives, alt text and focal point are
   modelled as data; no binary assets are processed.
5. **Domain verification is modelled.** The state machine is real and gates
   publication; no DNS or ACME call is made.
6. **Single-process concurrency.** Stock reservation is correct against sequential
   checkouts; real concurrency needs a database constraint, not application logic.
7. **No load, restore-at-scale or penetration testing.** Those are Phase 3 exit
   criteria and are not claimed here.
