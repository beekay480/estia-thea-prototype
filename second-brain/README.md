# Brian's Second Brain

A browser tool that lets Hege pose a question and get the answer Brian would give —
grounded in his decision framework, his portfolio, and his standing rules.

Open `second-brain/index.html` in a browser, or from the repo root:

```bash
python3 -m http.server 4177
```

then visit `http://127.0.0.1:4177/second-brain/`. It deploys to GitHub Pages with the
rest of the repo at `/second-brain/`. No build step, no backend, no API key.

## What it does

**Ask** — type a question in plain English. The tool works out what kind of question it
is (pricing, capital, expansion, risk, hiring, synergy, decision rights…), which venture
it concerns, and returns:

| Section | What it gives Hege |
| --- | --- |
| The read | How Brian would frame the question, and the angle he'd take |
| Brian's position | The standing doctrine that applies, with its source marked |
| What he'd do | That venture's default play, in order |
| Revenue lines | Every line ranked by speed to cash, with margin and capital intensity |
| Risk & upside | Named exposures with mitigations |
| Portfolio leverage | Where the answer compounds into another venture |
| Next actions | Three to five concrete steps |
| **Who decides** | Whether Hege can act or it is Brian's call |
| What is not known | Exactly what to pull, and from whom |

**Ventures** — the full card on each of the nine businesses.

**How Brian decides** — the framework, the doctrine, the reusable plays, the synergy map,
and the decision-rights list.

**Decision filter** — score an opportunity against Brian's seven criteria and get
**GO / SHAPE / PASS**, with the specific reasons it fails. Run this before putting
anything in front of him.

## The two rules that make it trustworthy

**1. Nothing is invented at answer time.** The engine matches the question to entries in
`knowledge.js` and frames them. It does not generate prose. If the knowledge base has
nothing on a subject, the answer says *"Nothing in Brian's brief covers this"* rather than
producing something plausible. That is deliberate — a second brain that bluffs is worse
than no second brain.

**2. Every claim is sourced.** Each entry carries a marker shown in the UI:

- 🟢 **Brian's stated position** — from his operating brief. Hege can repeat it as policy.
- 🔵 **Follows from Brian's rules** — a direct consequence of doctrine. Safe default.
- 🟡 **Assumption — confirm with Brian** — a reasonable strategic default, *not* confirmed.
  Never repeat outside the group without checking.

**No financial figures are held anywhere in this tool.** None were supplied, so none were
invented. Every venture card instead lists its open questions — what to pull and from
whom — and the answer surfaces those before any external conversation.

## When it can't answer

Every answer has a **Copy full context prompt for Claude** button. That assembles Brian's
whole framework plus the relevant venture detail into a prompt to paste into Claude — for
anything the written base cannot settle on its own. There is also **Copy one-page brief
for Brian**, which lays the question out in the structure he reads: the ask, framework
fit, cash and liquidity impact, risk, unknowns, recommendation.

## Keeping it current

`knowledge.js` is the asset; everything else is plumbing. To extend it, edit that file
only — matching is driven by `tags` and `aliases`, so no engine changes are needed.

- **New venture** → add to `ventures`. Give it generous `aliases` (how people actually
  refer to it in conversation) and `tags` (the concepts it should match on).
- **New rule Brian has set** → add to `doctrine` with `src: 'brian'`.
- **New repeatable pattern** → add to `plays`.
- **New cross-venture link** → add to `synergies` and reference its id from each
  venture's `synergyIds`.
- **Decision rights changed** → edit `escalation`.

Bump `meta.updated` when you do; it shows in the header.

Two things to watch when adding a venture:

- Keep single-word `aliases` genuinely distinctive. A generic alias such as `retail` would
  drag that venture into every retail question. Multi-word aliases are safe — they only
  match as whole phrases.
- Generic words inside a venture's *name* (`portfolio`, `ventures`, `design`, `africa`)
  are deliberately down-weighted in `brain.js`, so "portfolio gross margin" doesn't match
  Kloof Street **Portfolio**. Add to `GENERIC_NAME_WORDS` if a new name needs it.

## Files

```
second-brain/
  index.html     page shell
  knowledge.js   THE ASSET — doctrine, ventures, plays, synergies, decision rights
  brain.js       retrieval, intent detection, answer composition, decision filter
  ui.js          rendering
  brain.css      styling (light and dark)
```
