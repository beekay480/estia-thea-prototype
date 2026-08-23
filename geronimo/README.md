# Geronimo.africa — Release 1A Core MVP

The club operating system from *Development Build Specification v2.3*, built as a
running product: three demo club tenants, the full public club site, and the admin
console, on a multi-tenant platform layer with real isolation, permissions, audit,
consent, sponsor delivery, commerce and analytics.

Zero dependencies. Zero build step. Vanilla ES modules.

## Run it

```bash
python3 -m http.server 4177
# then open http://127.0.0.1:4177/geronimo/
```

ES modules need to be served over HTTP — opening `index.html` from the filesystem
will not work.

## Or open the single-file build

`dist/geronimo-standalone.html` is the whole product — stylesheet, every module and
the three demo tenants — in one 407 KB file with no external requests. Serve it over
HTTP and open it; nothing else is needed.

Rebuild after changing any source file:

```bash
npm i esbuild        # build-time only; the shipped page has no dependencies
node geronimo/build.mjs
```

That runs three steps in dependency order: icons, then the web app manifest and
service worker (whose cache version is derived from the content of everything it
precaches), then the single-file distribution — `dist/geronimo-standalone.html`
(a complete document) and `dist/geronimo-artifact.html` (the same page without the
document skeleton, for a host that supplies its own).

Exports behave differently depending on where the page is running. At the top level
they download. Published as an Artifact they go through the host's save surface, and
the viewer confirms each one. In any other frame — where a sandbox blocks downloads
outright — the export opens in a panel you can select and copy, rather than failing
silently.

## Test it

```bash
node --test 'geronimo/tests/*.test.js'
```

90 acceptance tests, one per gate in the specification. See
[`docs/geronimo/GATES.md`](../docs/geronimo/GATES.md) for the mapping.

## On a phone

The same page. It is responsive from 320px and Android-first, per the specification's
non-functional requirements — there is no separate mobile build.

The admin console adapts rather than shrinking: below 900px the sidebar collapses
behind a sticky bar carrying the current section and club, so content starts at the
top of every screen instead of below a full page of navigation. Tapping a section
navigates and closes the drawer. Sign out lives inside it.

## Design

Two surfaces, two treatments. The **public club site** is the fan-facing brand
surface and gets an editorial treatment; the **admin console** is an operator tool
and gets information design — denser, calmer, state encoded in form as well as
colour.

**Type.** Archivo Black carries display — scorelines, page titles, the club name —
and nothing else, so it keeps its force. Public Sans carries everything else,
including dense operator tables, where open apertures matter more than personality.
Both are embedded as woff2 data URIs in `assets/fonts.css` rather than linked, so
the product makes no third-party request at first paint on a slow network, and the
offline shell renders in the right face. Regenerate with
`node geronimo/build-fonts.mjs` only when changing the typefaces.

**Colour.** Club identity drives everything through the `--club-*` properties, set
at runtime from tenant data. The neutrals around them are chosen, not inherited: a
near-neutral with tiny chroma that has to sit under a green club, a red one and a
blue one without fighting any of them. Semantic colour — good, warning, critical —
is reserved for state and is never a club's accent, so "this needs attention" can
never be confused with "this is the club's brand".

**Both themes.** The palette is defined once on `:root` and only redefined in the
dark blocks, so the un-stamped default — what most viewers see — resolves as a
complete set. Dark is selected, not inverted: a warm-black ground that suits a
floodlit evening, with the semantic colours re-stepped so they carry rather than glow.

**Where the boldness goes.** Match day. The scoreboard gets the display face at full
size, a club-colour touchline and a floodlight fall-off; everything around it stays
quiet. There are no sparklines anywhere — the demo data has no honest time series
behind it, and a trend line drawn from nothing is worse than no trend. Stat tiles
carry a meter only where a real target exists, showing distance to that gate.

## Languages

The supporter-facing site ships in English, French, Portuguese, Swahili and Arabic,
with right-to-left layout for Arabic. A club's own locale is a tenant setting — the
Kenyan club opens in Swahili and the Moroccan one in Arabic — and a visitor can pick
a different language from the footer, which is remembered for that club only.

Dates, numbers and currency follow the locale too; a translated page that still
prints an English month name has only done half the job. Club-authored content is
not machine-translated: an article stays in the language the club wrote it in, and
bidi handling keeps Latin names and prose readable inside a right-to-left page.

The admin console is deliberately English. Operators are named, trained staff; the
public site is the reach surface the localisation requirement is really about.

**Swahili and Arabic need a native review before a club in those markets goes
live** — a launch checklist item, not a code change.

## Offline

Served over HTTPS, the app installs as a PWA and precaches its whole shell, so it
opens and navigates with no connection — which is the state a supporter is most
likely to be in on match day. When the connection drops the app says so and keeps
working from the device; live match updates resume when it returns.

The single-file build and the published artifact deliberately do not register a
service worker: neither can serve one, and attempting it would only produce a
failed request.

## Where to start

| I want to see… | Go to |
|---|---|
| The network and what is in scope | `#/` |
| A live club site | `#/c/harbour-city-fc` |
| A club still in onboarding, with launch blockers | `#/c/atlas-united` then Admin → Overview |
| The admin console | `#/admin` — pick any of six demo identities |
| Match day | Sign in as **Yaw Darko** (match operator) → Match day |
| Publishing | Sign in as **Nana Adjei** (editor) → Content |
| Sponsor approval and reporting | Sign in as **Zainab Ali** (commercial manager) → Sponsors |
| The pilot scorecard | Sign in as **Ama Boateng** (super admin) → Network |

Two identities require a second factor; the code is shown on screen rather than
emailed. Every role sees a different console — an editor has no finance or user
administration, and a tenant role cannot open the network view at all.

## A five-minute walkthrough

1. **Watch a match go live.** Sign in as the match operator → *Match day* → confirm
   squads → kick off → record a goal. Open the public match centre for that fixture
   in another tab: the event arrives with its measured latency shown against the
   5-second target. Lock the result, then try to record another event.
2. **Follow a club as a supporter.** `#/c/harbour-city-fc/follow` → enter any email →
   the one-time code is shown → land on your account page. Every optional consent
   starts **off**. Turn on club news, then turn it off and look at *Messages we sent or
   withheld* — the withheld ones are logged with their reason.
3. **Approve a sponsor creative.** Sign in as the commercial manager → *Sponsors*.
   Two creatives are awaiting approval, which is why the fill rate is below 100% and
   the *unfilled* table says `no_approved_creative`. Approve one and the number moves.
   Open a campaign report and export the CSV — that export is the sponsor-value gate.
4. **Create a club.** Sign in as the super admin → *Site settings* → *Create a new
   club*. The tenant, its page set, placements, first team and onboarding checklist
   are created with no deployment. It will refuse to publish until the launch
   checklist clears — including the market compliance review, which is a hard blocker
   before any supporter data is collected.
5. **Look at where the money goes.** Admin → *Network*. Two gates are failing on
   purpose. Atlas United is the club still in onboarding: one result locked late and
   6.5 support hours against a Pilot Club licence.

## Layout

```
geronimo/
  index.html            app shell
  assets/styles.css     one stylesheet; club identity arrives via CSS custom properties
  core/
    store.js            tenant-aware store — the isolation gate lives here
    rbac.js             roles, permissions, MFA
    flags.js            Release 1A/2/3 flags and locked non-goals
    events.js           the event dictionary, and its runtime validator
    realtime.js         pub/sub with a polling fallback, and latency measurement
    schema.js           collections, reserved entities, data-ownership classes
    platform.js         bootstrap: store + adapters + realtime + services
    seed.js             three design-partner clubs, built by calling the services
    adapters/           auth, email, messaging, payments, video, persistence
    services/           tenancy, content, football, audience, commercial,
                        commerce, analytics, ops
  app/
    main.js, router.js, dom.js, components.js
    public/             club site: shell, views, match centre, shop, fan
    admin/              console shell and sections
  tests/acceptance.test.js
```

## Documentation

- [Architecture](../docs/geronimo/ARCHITECTURE.md) — layering, isolation, adapters,
  what changes for production, and the limits of this build
- [Data model](../docs/geronimo/DATA_MODEL.md) — entities, reserved schema, ownership
- [Event taxonomy](../docs/geronimo/EVENT_TAXONOMY.md) — generated from the validator
- [Gates](../docs/geronimo/GATES.md) — what is discharged, what is not
- [Pilot scorecard](../docs/geronimo/PILOT_SCORECARD.md) — section 10 and pricing

## What is deliberately not here

Every non-goal from section 18. Three are locked in the flag registry so they cannot
be enabled from the console — betting, owned streaming, native app. The Release 2 and
3 pillars are designed into the schema and visible as gated flags, each carrying the
condition that would unlock it, but none of them ships.

The honest limits of the prototype — client-side rendering, mock providers, modelled
TLS, no load or penetration testing — are listed in
[Architecture §10](../docs/geronimo/ARCHITECTURE.md).

## Resetting

Admin → *Operations* → *Data & backup* → *Reset demo data* rebuilds the three tenants.
The same screen exports a backup and restores one, which is the restore test the
launch gate asks for.
