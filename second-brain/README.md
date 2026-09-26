# Brian's Second Brain

A browser tool that holds how Brian decides, what the portfolio is, and what he has
already decided — then answers questions from it, works situations through, and
generates briefings he can hand to other people.

Open `second-brain/index.html` in a browser, or from the repo root:

```bash
python3 -m http.server 4177
```

then visit `http://127.0.0.1:4177/second-brain/`. It deploys to GitHub Pages with the
rest of the repo at `/second-brain/`. No build step, no backend, no API key.

## The six tabs

**Ask** — a question in plain English. Returns Brian's position, the venture's default
play, revenue lines ranked by speed to cash, risks, portfolio leverage, next actions,
**who decides** (Brian or not), and what the brief does not know.

**Solve** — a *situation* rather than a question. Returns the structural options with
each one marked **Preferred / Fallback / Avoid**, rated on cash, capital and scale; a
recommendation; any precedent from decisions already logged; risks to price in; moves
for this week and this quarter; and who to involve. The decision filter (GO / SHAPE /
PASS against the seven criteria) sits underneath it.

**Context packs** — the output side. Pick an audience and a set of ventures, get a
paste-ready briefing document. Copy it or download it as Markdown.

**Ventures** · **Playbook** — the reference layer: full card per business; the
framework, doctrine, plays, synergy map and decision-rights list.

**Capture** — the input side. Log a decision, add a standing rule, add or edit a
venture. No code, no developer.

## The loop that makes it a product

```
Capture a decision  →  it becomes precedent in Solve
                    →  its rule becomes doctrine driving every Ask answer
                    →  it appears in the packs Brian hands out
```

Logging a decision with a **standing rule** writes that rule into doctrine
automatically, carrying the decision as its provenance. Delete the decision and the
rule goes with it, so the two never drift apart.

## Context packs: the internal/external split

This is the part that matters most, because the failure mode is pasting internal
material into a partner email.

| Audience | Scope | Gets |
| --- | --- | --- |
| New venture head / team member | Internal | Everything, including open questions and decision rights |
| Hege / chief of staff | Internal | Everything, weighted to acting on Brian's behalf |
| Partner or counterparty | **External** | Positioning, what we bring, what we're looking for |
| Investor or lender | **External** | Portfolio shape and the enterprise-value logic |
| An AI assistant | Internal | The full operating context as a prompt |

External packs have internal risk mitigations, open questions, decision rights and any
**unconfirmed assumption** stripped out by the generator — not by whoever is copying.

## The three rules that make it trustworthy

**1. Nothing is invented at answer time.** The engine matches to written entries and
frames them. Ask it something outside coverage and it says *"Nothing in Brian's brief
covers this"* rather than producing something plausible. Solve says the options are the
standing structural choices, not a position Brian has taken.

**2. Every claim is sourced.** 🟢 Brian's stated position · 🔵 follows from his rules ·
🟡 assumption, confirm before repeating outside.

**3. No financial figures are held anywhere.** None were supplied, so none were
invented. Each venture lists what to pull and from whom instead.

## Where the data lives — read this before relying on it

The app ships with a written base in `knowledge.js`. **Everything added in Capture is
saved in that browser only.** It does not reach Hege, another device, or anyone who
receives a pack. Three ways to move it:

- **Export** writes a `.json` of your additions. **Import** merges it on another device.
- Hand that `.json` to a developer to fold into `knowledge.js` and it becomes canonical
  for everyone on the deployed site.
- If the browser blocks local storage (private window, site data disabled), Capture says
  so in red and keeps working for the session only.

Making captured knowledge shared and multi-device needs a backend or a hosted artifact
with a shared database — a deliberate next step, not something this static build does.

## Extending the shipped base

`knowledge.js` is the asset; everything else is plumbing. `ventures`, `doctrine`,
`plays`, `synergies`, `decisions` and `escalation` are matched on `tags` and `aliases`,
so new entries need no engine changes. Two traps:

- Keep single-word `aliases` distinctive. A generic alias like `retail` drags that
  venture into every retail question. Multi-word aliases only match as whole phrases, so
  they are safe.
- Generic words inside a venture *name* (`portfolio`, `ventures`, `design`, `africa`)
  are down-weighted in `brain.js` so "portfolio gross margin" doesn't match Kloof Street
  **Portfolio**. Add to `GENERIC_NAME_WORDS` if a new name needs it.

Solve's options live in `OPTION_SETS` in `solve.js` — one set per kind of situation,
authored in Brian's preference order. Pack audiences and what each may see live in
`AUDIENCES` and `SECTIONS` in `packs.js`.

## Files

```
second-brain/
  index.html     page shell
  knowledge.js   THE ASSET — doctrine, ventures, plays, synergies, decision rights
  store.js       makes it writable: overlay, merge, export/import
  brain.js       retrieval, intent detection, answer composition, decision filter
  solve.js       situation → options → recommendation, precedent matching
  packs.js       briefing generation + the internal/external filter
  ui.js          Ask, Ventures, Playbook, filter
  ui2.js         Solve, Context packs, Capture
  brain.css      styling (light and dark)
```
