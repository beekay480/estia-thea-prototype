# EstiaTuition Parent Portal + Thea Diagnostic Prototype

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

## ClearMark demo

A separate working demo of the ClearMark trademark-screening product lives in [`clearmark/`](clearmark/README.md) and is served at `/clearmark/` on the same Pages site.
