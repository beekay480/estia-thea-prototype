# EstiaTuition Parent Portal + Thea Diagnostic Prototype

> **Also in this repo:** [`second-brain/`](second-brain/) — Brian's Second Brain, a
> browser tool that lets Hege pose a question and get the answer Brian would give, with
> his decision framework, the nine ventures, and a clear split of what she can decide
> versus what needs him. Deploys to `/second-brain/`.


A browser prototype for showing the core product journey to Brian:

1. Parent Portal
2. Child Set-Up
3. Thea Diagnostic
4. Diagnostic Report
5. Video + Multiple Choice Learning Path

## Open locally

Open `index.html` in a browser, or run:

```bash
python3 -m http.server 4177
```

from this folder and visit `http://127.0.0.1:4177`.

## Demo narrative

- The parent portal sells reassurance and visible progress.
- Child set-up captures only the personalisation fields needed for the first diagnostic.
- Thea introduces the learning moment, plays a placeholder video module, then starts MCQs.
- Diagnostic results translate performance into strengths, gaps, and next steps.
- The learning path sequences videos, MCQs, streak practice, tutor support, and parent-visible reporting.

## Live deployment

This prototype is ready for GitHub Pages.

Recommended repo name:

```text
estia-thea-prototype
```

Once pushed to GitHub, the included workflow deploys the static site from `main` to GitHub Pages.

Expected public URL format:

```text
https://<github-username>.github.io/estia-thea-prototype/
```

## Next feature candidates

- Real Estia video thumbnails and topic taxonomy.
- More robust question bank by age/stage.
- Parent login/auth mock.
- Tutor weak-area view.
- Weekly report export / email preview.
- Data capture into Airtable/Google Sheets before full app build.
