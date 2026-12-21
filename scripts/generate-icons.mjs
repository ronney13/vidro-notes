#!/usr/bin/env node
// Generates the Vidro Notes icon set (PNG + ICO) with no external deps.
// A glass tile holding a note card with a small microphone badge.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
const ICONS = path.join(BUILD, 'icons');

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (a, b, t) => a.map((value, index) => value + (b[index] - value) * t);

function sdRoundBox(px, py, halfW, halfH, radius) {
  const qx = Math.abs(px) - halfW + radius;
  const qy = Math.abs(py) - halfH + radius;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const lengthSq = bax * bax + bay * bay;
  const h = lengthSq ? clamp((pax * bax + pay * bay) / lengthSq) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h);
}

// Returns [r, g, b, alpha] in 0..1 for one sample.
function shade(px, py, size) {
  const half = size / 2;
  const sdf = sdRoundBox(px - half, py - half, size * 0.46, size * 0.46, size * 0.215);
  const coverage = clamp(0.5 - sdf, 0, 1);
  if (coverage <= 0) return [0, 0, 0, 0];

  const u = px / size;
  const v = py / size;
  const t = clamp((u + v) / 2);

  // Deep glass tile.
  let color = mix([0x1a / 255, 0x12 / 255, 0x36 / 255], [0x06 / 255, 0x06 / 255, 0x0d / 255], t);

  // Violet glow in the upper left.
  const glow = Math.max(0, 1 - Math.hypot(u - 0.28, v - 0.16) / 0.66) ** 2;
  color = color.map((value, index) => value + [0x7c / 255, 0x5c / 255, 0xff / 255][index] * glow * 0.5);

  // Cyan breath at the bottom right.
  const breath = Math.max(0, 1 - Math.hypot(u - 0.8, v - 0.9) / 0.5) ** 2;
  color = color.map((value, index) => value + [0x22 / 255, 0xd3 / 255, 0xee / 255][index] * breath * 0.2);

  // Pink hint at the top right.
  const pink = Math.max(0, 1 - Math.hypot(u - 0.82, v - 0.28) / 0.42) ** 2;
  color = color.map((value, index) => value + [0xf4 / 255, 0x72 / 255, 0xb6 / 255][index] * pink * 0.16);

  // Specular sheen.
  const sheen = Math.max(0, 1 - Math.hypot(u - 0.26, v - 0.1) / 0.4) ** 3;
  color = color.map((value) => value + sheen * 0.2);

  // --- Note card -------------------------------------------------
  const cardCy = -size * 0.035;
  const cardSdf = sdRoundBox(px - half, py - half - cardCy, size * 0.225, size * 0.26, size * 0.055);
  const cardCov = clamp(0.5 - cardSdf, 0, 1);
  if (cardCov > 0) {
    const glassT = clamp((v - 0.14) / 0.62);
    const cardColor = mix([0.52, 0.58, 0.9], [0.78, 0.72, 1], glassT);
    color = mix(color, cardColor, cardCov * 0.22);
  }

  // Card rim.
  const rim = clamp(0.5 - Math.abs(cardSdf) - size * 0.0035, 0, 1);
  color = mix(color, [1, 1, 1], rim * 0.4);

  // --- Written lines ---------------------------------------------
  const lines = [
    { y: -0.105, from: -0.145, to: 0.105 },
    { y: -0.01, from: -0.145, to: 0.075 },
    { y: 0.085, from: -0.145, to: 0.02 },
  ];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const ax = half + size * line.from;
    const bx = half + size * line.to;
    const ay = half + cardCy + size * line.y;
    const distance = sdSegment(px, py, ax, ay, bx, ay) - size * 0.0105;
    const alpha = clamp(0.5 - distance, 0, 1) * 0.9;
    if (alpha > 0) {
      const lineColor = mix(
        [0x8b / 255, 0x5c / 255, 0xf6 / 255],
        [0x22 / 255, 0xd3 / 255, 0xee / 255],
        index / (lines.length - 1),
      );
      color = mix(color, lineColor, alpha);
    }
  }

  // --- Microphone badge ------------------------------------------
  const micX = half + size * 0.235;
  const micY = half + size * 0.235;
  const micR = size * 0.12;
  const badgeDistance = Math.hypot(px - micX, py - micY) - micR;
  const badgeCoverage = clamp(0.5 - badgeDistance, 0, 1);
  if (badgeCoverage > 0) {
    const badgeT = clamp((py - (micY - micR)) / (micR * 2));
    const badgeColor = mix(
      [0x8b / 255, 0x5c / 255, 0xf6 / 255],
      [0xf4 / 255, 0x72 / 255, 0xb6 / 255],
      badgeT,
    );
    color = mix(color, badgeColor, badgeCoverage);
  }
  const badgeRim = clamp(0.5 - Math.abs(badgeDistance) - size * 0.0025, 0, 1);
  color = mix(color, [1, 1, 1], badgeRim * 0.35);

  // Microphone glyph.
  const glyph = [
    sdRoundBox(px - micX, py - (micY - size * 0.03), size * 0.022, size * 0.038, size * 0.022),
    sdSegment(px, py, micX, micY + size * 0.042, micX, micY + size * 0.07) - size * 0.008,
    sdSegment(px, py, micX - size * 0.024, micY + size * 0.07, micX + size * 0.024, micY + size * 0.07) - size * 0.007,
  ];
  if (py > micY - size * 0.006) {
    glyph.push(Math.abs(Math.hypot(px - micX, py - (micY - size * 0.006)) - size * 0.052) - size * 0.0085);
  }
  for (const distance of glyph) {
    const alpha = clamp(0.5 - distance, 0, 1) * 0.95;
    if (alpha > 0) color = mix(color, [0.99, 0.99, 1], alpha);
  }

  return [clamp(color[0]), clamp(color[1]), clamp(color[2]), coverage];
}

function render(size) {
  const supersample = 3;
  const width = size * supersample;
  const accum = new Float64Array(size * size * 4);

  for (let y = 0; y < width; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = shade((x + 0.5) / supersample, (y + 0.5) / supersample, size);
      const index = (Math.floor(y / supersample) * size + Math.floor(x / supersample)) * 4;
      accum[index] += r * a;
      accum[index + 1] += g * a;
      accum[index + 2] += b * a;
      accum[index + 3] += a;
    }
  }

  const samples = supersample * supersample;
  const output = new Uint8Array(size * size * 4);
  for (let index = 0; index < size * size; index += 1) {
    const alpha = accum[index * 4 + 3] / samples;
    output[index * 4 + 3] = Math.round(alpha * 255);
    if (alpha > 0) {
      output[index * 4] = Math.round(clamp(accum[index * 4] / samples / alpha) * 255);
      output[index * 4 + 1] = Math.round(clamp(accum[index * 4 + 1] / samples / alpha) * 255);
      output[index * 4 + 2] = Math.round(clamp(accum[index * 4 + 2] / samples / alpha) * 255);
    }
  }
  return output;
}

/* PNG --------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(rgba, width, height) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ICO --------------------------------------------------------------------- */

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  let offset = 6 + entries.length * 16;
  const directory = [];
  for (const { size, data } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    directory.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...directory, ...entries.map((entry) => entry.data)]);
}

/* Main -------------------------------------------------------------------- */

const SIZES = [16, 24, 32, 48, 64, 128, 256, 512];
fs.mkdirSync(ICONS, { recursive: true });

const pngs = new Map();
for (const size of SIZES) {
  const png = encodePng(render(size), size, size);
  pngs.set(size, png);
  fs.writeFileSync(path.join(ICONS, `${size}x${size}.png`), png);
  console.log(`icons: ${size}x${size}.png`);
}

fs.writeFileSync(path.join(BUILD, 'icon.png'), pngs.get(512));
fs.writeFileSync(path.join(BUILD, 'icon.ico'), encodeIco(
  [16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, data: pngs.get(size) })),
));
console.log('icons: icon.png (512) and icon.ico written');
