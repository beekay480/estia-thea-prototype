/**
 * Generate the app icons.
 *
 * Written as a tiny PNG encoder rather than shipping an SVG in the manifest,
 * because SVG icon support across installable-PWA implementations is uneven and
 * a missing icon means the app is not installable at all.
 *
 * The mark is geometric on purpose: a gold ring with a gap on the platform's dark
 * ground. It reads as both a G and a ball at 48px, and needs no font to render.
 *
 *   node geronimo/build-icons.mjs
 */

import { deflateSync } from 'node:zlib';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const GROUND = [11, 18, 32];      // #0b1220
const MARK = [242, 183, 5];       // #f2b705

// ------------------------------------------------------------- PNG encoding

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** @param pixels RGBA bytes, row-major, length = size * size * 4 */
function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;        // bit depth
  ihdr[9] = 6;        // colour type: RGBA
  // 10..12 default to 0: deflate, adaptive filtering, no interlace

  // One filter byte (0 = none) per scanline.
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// ------------------------------------------------------------------ drawing

/**
 * Anti-aliased by supersampling: each pixel is sampled on a 3×3 grid and the
 * coverage averaged. Cheap, and it keeps the ring's edge clean at 192px.
 */
function drawIcon(size, { maskable = false } = {}) {
  const pixels = Buffer.alloc(size * size * 4);
  const c = size / 2;

  // A maskable icon may be cropped to a circle, so the mark sits inside the
  // safe zone — the middle 80% — and the ground runs to the edge.
  const scale = maskable ? 0.30 : 0.36;
  const outer = size * scale;
  const inner = outer * 0.62;
  const corner = maskable ? 0 : size * 0.22;

  // The gap in the ring, forming the G's opening, on the lower right.
  const gapFrom = -0.55;
  const gapTo = 0.30;

  const samples = 3;
  const step = 1 / (samples + 1);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let groundHits = 0;
      let markHits = 0;

      for (let sy = 1; sy <= samples; sy += 1) {
        for (let sx = 1; sx <= samples; sx += 1) {
          const px = x + sx * step;
          const py = y + sy * step;

          if (insideRoundedSquare(px, py, size, corner)) groundHits += 1;

          const dx = px - c;
          const dy = py - c;
          const dist = Math.hypot(dx, dy);
          if (dist <= outer && dist >= inner) {
            const angle = Math.atan2(dy, dx);
            if (!(angle > gapFrom && angle < gapTo)) markHits += 1;
          }
          // The G's crossbar: a horizontal stroke into the centre from the gap.
          if (Math.abs(dy) <= size * 0.035 && dx >= inner * 0.1 && dx <= outer) markHits += 1;
        }
      }

      const total = samples * samples;
      const groundAlpha = groundHits / total;
      const markAlpha = Math.min(1, markHits / total);
      const offset = (y * size + x) * 4;

      // Composite the mark over the ground, then the ground over transparency.
      const r = Math.round(GROUND[0] * (1 - markAlpha) + MARK[0] * markAlpha);
      const g = Math.round(GROUND[1] * (1 - markAlpha) + MARK[1] * markAlpha);
      const b = Math.round(GROUND[2] * (1 - markAlpha) + MARK[2] * markAlpha);
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
      pixels[offset + 3] = Math.round(255 * groundAlpha);
    }
  }
  return pixels;
}

function insideRoundedSquare(x, y, size, corner) {
  if (x < 0 || y < 0 || x > size || y > size) return false;
  if (corner <= 0) return true;
  const cx = Math.min(Math.max(x, corner), size - corner);
  const cy = Math.min(Math.max(y, corner), size - corner);
  return Math.hypot(x - cx, y - cy) <= corner;
}

// -------------------------------------------------------------------- build

export async function buildIcons() {
  const here = dirname(fileURLToPath(import.meta.url));
  const out = join(here, 'assets');
  await mkdir(out, { recursive: true });

  const targets = [
    { name: 'icon-192.png', size: 192, maskable: false },
    { name: 'icon-512.png', size: 512, maskable: false },
    { name: 'icon-maskable-512.png', size: 512, maskable: true },
    { name: 'apple-touch-icon.png', size: 180, maskable: true }
  ];

  const written = [];
  for (const target of targets) {
    const png = encodePng(target.size, drawIcon(target.size, { maskable: target.maskable }));
    await writeFile(join(out, target.name), png);
    written.push(`${target.name} (${Math.round(png.length / 1024)} KB)`);
  }
  return written;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const written = await buildIcons();
  console.log(`Wrote ${written.length} icons: ${written.join(', ')}`);
}
