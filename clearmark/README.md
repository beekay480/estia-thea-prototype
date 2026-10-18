# ClearMark: working demo

A browser build of the ClearMark technical specification (Capisoft, 12-10-2026). It runs the
whole product loop: invite → sign-in by link → screening run → evidence report → counsel handoff,
plus register search, credits and billing, and the admin side. It runs on a **synthetic register**
of 282 fictional marks, so the scoring engine, trust rules and commercial model can be shown and
tested before the €169,600 production build is commissioned.

## Run it

```bash
python3 -m http.server 4177   # from the repo root
# open http://127.0.0.1:4177/clearmark/
```

On GitHub Pages it is served at `/clearmark/` next to the Estia prototype. Click **Sign in as admin**,
then pick a demo scenario.

## Test it

```bash
cd clearmark && npm test       # Node 20+, no dependencies
```

24 regression tests encode the trust rules R1–R9, the five verdict tiers, the matching strategies and
the credit and webhook rules. Per the spec, a change that breaks one is a defect, not a trade-off.

## What maps to the spec

| Spec | In this build |
|---|---|
| §3 Searching the register | Exact, fuzzy and phonetic search; filters by class, status, territory, owner and date; mark pages, owner pages with entity resolution, saved searches, shortlists |
| §4 Scoring engine | Visual (descriptive tails stripped, exact, containment, edit distance, trigram), per-language phonetics (en/de/fr/nl/es/it), conceptual translations, families, crowding correction, goods wording and coordinated classes, right strength, owner enforcement (raises a tier, never creates one), absolute grounds per class, coexistence moderation, unregistered use, availability, linguistic screen with native-speaker gate |
| §5 Trust rules | Coverage before findings, provenance on every record, absence stated, measured confidence, Madrid cap, stale-data penalty, full audit log, badged deterministic narrative |
| §7 Trials, plans, payment | Credit ledger by email (credits before sign-up), invites with their own trial, reserve → consume/release, packs and plans, idempotent signed webhooks, period reset, dunning → read-only |
| §8 Admin and analytics | Users and orgs, invites, credits, trials, limits, reports, cost and margin, the seven "what gets measured" questions, Brevo outbox |
| §9 Delivery | Admin → Platform switches between phases 1, 2 and 3, to show what a customer gets at the end of each |

## What is simulated

The register, owners, case numbers and web hits are fictional (web URLs use the reserved `.example` TLD).
Stripe Checkout, Brevo email, the crawl provider and the company registers are simulated, and the
narrative uses the deterministic fallback (R3) in place of Bedrock. A live RDAP `.com` check can be
switched on in Admin → Platform. Pack and plan prices are illustrative placeholders, to be set once
the crawl provider's per-report cost is confirmed.

Code: `js/engine.js` (pure scoring engine, all weights in `WEIGHTS`), `js/data.js` (synthetic data and
lexicons), `js/store.js` (accounts, ledger, billing, analytics), `js/app.js` (UI).
