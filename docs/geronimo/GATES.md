# Release gates — what this build discharges, and what it does not

Companion to *Development Build Specification v2.3*, sections 8, 10 and 13. Each row
states the gate, what was built, and how it is proved. **Proof** names an automated
test in `geronimo/tests/acceptance.test.js` where one exists; where the gate needs
live infrastructure or a commercial act, it says so instead of claiming a pass.

Run the suite: `node --test 'geronimo/tests/*.test.js'` — 90 tests.

---

## Section 8 — Security, privacy and rights gates

| Gate | Built | Proof |
|---|---|---|
| **Tenant isolation** — one club cannot access another's content, fans, campaigns, orders, analytics or users | Tenant resolved from the session, never from caller input; `insert` re-stamps `tenantId`; `require` throws on a foreign row; one audited cross-tenant path behind a platform role | 7 tests under *tenant isolation*, including a sweep over every tenant-scoped collection |
| **Privileged access** — MFA, least privilege, separate permissions for publish, match scoring, finance, user admin, export | Six roles; those five permissions held apart; `match.lock` separated from `match.correct`; MFA gates every permission on a privileged role | 5 tests under *rbac* |
| **Fan data & consent** — granular consent, suppression and withdrawal honoured | Five purposes with lawful bases; consent as an append-only log; one send gate ordering suppression → consent → minors → channel → flag → provider; withheld messages logged with reasons | 6 tests under *consent* |
| **Minors / player data** — guardian/club authority and market review | Under-16 blocked from commercial and profiling at the send gate regardless of consent; market compliance review is a hard launch blocker | *consent: a minor is never sent a commercial message*; *site factory: blocked from launch* |
| **Streaming / video rights** — no stream without rights evidence | Single rights decision point; territory, blackout, age, entitlement and window enforced; no rights record ⇒ no player; provider allow-list | 3 tests under *video* |
| **Payments / commerce** — hosted/tokenised, no raw card storage, refunds reconcile | Hosted-session adapter; `assertNoCardData` throws on any card-shaped field; fee ledger with pro-rata reversal; three-way reconciliation | 6 tests under *commerce* |
| **Advertising** — gambling excluded unless the non-goal is explicitly changed | `createSponsor` refuses gambling categories; `betting` flag locked against tenant override | *sponsors: betting and gambling categories are refused*; *flags: declared non-goals cannot be enabled* |
| **Data transfer / residency** — country assessment before collecting personal data | `completeComplianceReview` records lawful basis, residency and minors policy; publication is blocked without it | *site factory: a new club is created, blocked from launch, then published* |
| **Incident response** — alerting, escalation, breach playbook, restore test | Support console, ticket states, backup/restore in the ops console | Restore proved by *resilience: a backup restores to an identical state*. **Alerting, escalation ownership and the breach playbook are operational artefacts, not code — not discharged here.** |

---

## Section 4 — Epic acceptance proofs

| Epic | Acceptance proof required | Status |
|---|---|---|
| Tenant & Club Site Factory | New demo club launched from admin; SSL works; responsive and SEO checks | **Built.** Tenant, page set, placements, team and checklist created with no deployment; domain/TLS state machine gates publication; per-tenant SEO metadata. Verified in-browser. SSL issuance is modelled, not performed |
| Admin Identity & Permissions | Tenant-scoped role tests; audit for publishing, scoring, finance, user admin | **Built and proved** — *rbac* and *audit* tests |
| CMS & Media | Mobile article with optimised media publishes, unpublishes, logs all transitions | **Built and proved** — 5 tests under *cms*, plus a 360px preview in the editor |
| Football Data & Match Centre | Operator updates live match; event p95 ≤ 5s; result locks with audit | **Built and proved** — 7 tests under *match*. Latency is measured through the real delivery path; **it is not a load test** |
| Fan Identity, Follow & Consent | Register, follow, change preference, withdraw, export/delete | **Built and proved** — *consent* tests and the in-browser supporter journey |
| Sponsors & Inventory | Serves only approved creative inside dates; report exports by club/placement/date | **Built and proved** — 6 tests under *sponsors*; CSV export from the console |
| Shop-light Commerce | No raw card storage; order/payment reconcile; overselling controlled; fee visible | **Built and proved** — 6 tests under *commerce* |
| Analytics & Event Taxonomy | Events reconcile to dashboard; no ambiguous metrics; sample sponsor report | **Built and proved** — *taxonomy* and *analytics* tests; glossary generated from the dictionary |
| Operations & Automation | Support hours tracked; automation completes onboarding/report tasks | **Built and proved** — *economics* and *automation* tests. Six workflows that each do real work and book hours from what they actually did; a run that finds nothing books nothing. Checklist, support console, flags, audit, backup/restore |
| Video Orchestration | Restricted/unavailable states display correctly; external player loads safely | **Built and proved** — *video* and *video authoring* tests. A club can now create an embed and its rights record from the console, so the proof is exercisable by a customer; the demo page lets you change territory, age and entitlement and watch the decision change |

---

## Section 5 — Critical user journeys

All six are implemented and were driven end to end in a headless browser:

| Journey | Where |
|---|---|
| Club onboarding | Admin → Site settings → Create a club → configure → publish |
| Club editor publishing | Admin → Content → draft → mobile preview → schedule/publish |
| Match day | Admin → Match day → confirm squads → kick off → events → lock |
| Supporter following | Club site → Follow → one-time code → account → consent and channels |
| Sponsor campaign | Admin → Sponsors → sponsor → campaign → creative → approve → report → export |
| Shop order | Club site → Shop → variant → basket → hosted checkout → order state |

---

## Section 10 — Validation gates (live pilot)

These are **commercial and operational** gates. The product measures them; it cannot
pass them. The scorecard is at Admin → Network, and it deliberately shows the demo
data failing two gates rather than presenting a green board.

| Gate | Measured by | On the demo data |
|---|---|---|
| Paid demand | Tenant count and commercial terms | **Pass** — gate closed in v2.3 |
| Operator discipline | `result_locked.onTime` ÷ played fixtures, target ≥ 90% | **Fail** — Atlas United at 75% |
| Content cadence | Articles published in the last 7 days, target ≥ 2 | Pass |
| Fan adoption | Followers ÷ registrations against the per-club baseline | Watch — baseline is contractual |
| Sponsor value | A delivered, exportable report | Watch until one is exported |
| Economics | Support hours, infra cost, gross margin | **Fail** — Atlas United at 19% margin |
| Reliability | Live p95, uptime, restore test | Pass on p95 and restore; **uptime needs production** |
| Repeatability | Clubs requiring bespoke modules | Pass — zero |

Atlas United fails two gates by design: it is the club still in onboarding, with a
late result and heavy support hours. A scorecard that cannot show a failure is not
evidence of anything.

---

## Section 13 — Definition of Done for pilot launch

| Item | Status |
|---|---|
| Tenant configured, branded, published and domain-secured without a deployment | **Done** (TLS modelled) |
| Role-based access and tenant isolation tests pass; privileged actions auditable | **Done** |
| Editor publishes with optimised media; operator runs a fixture and locks the result | **Done** |
| Fan can follow, manage preferences, withdraw consent, request export/deletion | **Done** |
| Sponsor campaign serves approved creative and exports auditable delivery metrics | **Done** |
| Shop-light works with hosted payments and reconcileable states | **Done** |
| Dashboards reconcile to documented definitions; sample sponsor report generated | **Done** |
| Performance, accessibility, backup/restore, security scan, low-end Android checks | **Partial** — restore done; responsive-from-320px, escaping, sanitisation, alt-text enforcement, contrast checking and an offline PWA shell are built and tested. **A formal accessibility audit, a security scan and low-end Android device testing have not been run** |
| Support console, onboarding checklist, feature flags, incident process, automation | **Partial** — all built except the incident process, which is operational |
| Pilot scorecard ready to track cash, cadence, compliance, growth, sponsor value, support hours, margin | **Done** |

---

## Section 14 — Non-functional requirements

| Requirement | Status |
|---|---|
| Performance — mobile LCP ≤ 2.5s p75 | **Not met by this build.** Public pages are client-rendered; production must server-render them. An offline PWA shell now removes the network from repeat visits |
| Live latency — p95 ≤ 5s | **Met and measured** on the real delivery path, not load-tested |
| Accessibility — WCAG 2.2 AA | **Partial** — alt text enforced, contrast checked and tested, focus visible, reduced-motion respected, responsive from 320px. No formal audit |
| Compatibility — responsive from 320px, Android-first | **Met**, verified on an iPhone 13 viewport and at 320px including the admin console |
| Resilience — backups, restore test | **Met** — restore proved by test and available in the ops console |
| Localisation — Unicode, timezone/date/score formats, translation-ready for en/fr/pt/sw/ar | **Met for the supporter-facing site.** All five languages complete, RTL for Arabic, dates and numbers formatted per locale. The admin console stays English by design. **Swahili and Arabic need a native review before those markets go live** |
| Availability, scalability, observability, security scanning | **Need production** — not claimed here |

## Not built, on purpose

Every explicit non-goal from section 18 is absent. Three are locked in the flag
registry so they cannot be switched on from the console: `betting`,
`owned_streaming`, `native_app`. The rest — full live-score feed replacement,
Geronimo-funded production, warehousing and ticketing, unlimited custom design, open
social network, advanced scouting, simultaneous multi-jurisdiction launch, personal
data products — have no code path in this repository at all.

Release 2 and 3 pillars are designed into the schema and visible as gated flags:
AI match intelligence, memberships, low-bandwidth reach, sponsor intelligence, fan
wallet, Player Passport, league data products. Each carries the gate condition that
would unlock it. A test enforces that they ship off and that each states its gate.
