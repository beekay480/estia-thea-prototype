/**
 * Build the single-file distribution.
 *
 * Produces `dist/geronimo-standalone.html`: the whole club operating system —
 * stylesheet, every module, the three demo tenants — in one file with no external
 * requests. That is what makes it publishable to a host that will not serve a
 * module graph, and what lets someone open it from a URL and use the product.
 *
 *   node geronimo/build-standalone.mjs
 *
 * esbuild is a build-time dependency only; the shipped page has none.
 */

import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');

export async function buildStandalone() {
const result = await build({
  entryPoints: [join(here, 'app/main.js')],
  bundle: true,
  format: 'esm',
  target: ['chrome110', 'safari16', 'firefox110'],
  platform: 'browser',
  write: false,
  legalComments: 'none',
  minify: false          // readable output: this is a review artefact, not a payload
});

const script = result.outputFiles[0].text;
const fonts = await readFile(join(here, 'assets/fonts.css'), 'utf8');
const css = fonts + '\n' + await readFile(join(here, 'assets/styles.css'), 'utf8');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>Geronimo.africa</title>
<meta name="description" content="The club operating system for African football: club site, match centre, supporter identity, sponsor inventory and commerce." />
<meta name="theme-color" content="#0b1220" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230b1220'/%3E%3Ctext x='16' y='22' font-family='system-ui,sans-serif' font-size='16' font-weight='700' fill='%23f2b705' text-anchor='middle'%3EG%3C/text%3E%3C/svg%3E" />
<style>
${css}
</style>
</head>
<body>
<div id="app">
<noscript>
<div style="padding:32px;max-width:640px;margin:0 auto">
<h1>JavaScript is required</h1>
<p>This build renders the club sites and the admin console in the browser.
A production deployment server-renders the public club pages, so they work without JavaScript.</p>
</div>
</noscript>
</div>
<div id="toastHost" role="status" aria-live="polite"></div>
<script type="module">
${script}
</script>
</body>
</html>
`;

/*
 * Second output, for publishing as an Artifact. That host supplies the document
 * skeleton itself, so this variant carries no doctype, html, head or body tags —
 * just the title, the stylesheet, the mount points and the bundle. The title comes
 * first because only the opening bytes of the file are scanned for it, and the
 * stylesheet alone is larger than that window.
 */
const artifact = `<title>Geronimo.africa</title>
<style>
${css}
</style>
<div id="app">
<noscript>
<div style="padding:32px;max-width:640px;margin:0 auto">
<h1>JavaScript is required</h1>
<p>This build renders the club sites and the admin console in the browser.
A production deployment server-renders the public club pages, so they work without JavaScript.</p>
</div>
</noscript>
</div>
<div id="toastHost" role="status" aria-live="polite"></div>
<script type="module">
${script}
</script>
`;

await mkdir(out, { recursive: true });
const standalonePath = join(out, 'geronimo-standalone.html');
const artifactPath = join(out, 'geronimo-artifact.html');
await writeFile(standalonePath, html, 'utf8');
await writeFile(artifactPath, artifact, 'utf8');

const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`Wrote ${standalonePath}  (${kb(Buffer.byteLength(html))}) — open directly over HTTP`);
console.log(`Wrote ${artifactPath}  (${kb(Buffer.byteLength(artifact))}) — for publishing as an Artifact`);
console.log(`  script ${kb(Buffer.byteLength(script))} · styles ${kb(Buffer.byteLength(css))}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildStandalone();
}
