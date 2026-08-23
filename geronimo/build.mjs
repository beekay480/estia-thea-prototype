/**
 * Build everything, in the order the outputs depend on each other.
 *
 *   node geronimo/build.mjs
 *
 * Icons first, because the manifest lists them and the service worker precaches
 * them; then the manifest and worker; then the single-file distribution, which
 * bundles the same sources.
 */

import { buildIcons } from './build-icons.mjs';
import { buildPwa } from './build-pwa.mjs';
import { buildStandalone } from './build-standalone.mjs';

const icons = await buildIcons();
console.log(`Icons: ${icons.join(', ')}`);

const { version, assets } = await buildPwa();
console.log(`PWA: manifest.webmanifest and sw.js — cache ${version}, ${assets} precached assets`);

await buildStandalone();
