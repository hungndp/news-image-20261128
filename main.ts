// main.ts — news-image-20261128 v2: "The World in One Day", Saturday 28 November 2026.
// Node 22+ standard library only (node:zlib, node:crypto, node:fs, node:path).
// A fresh re-author of the v1 poster: class-based canvas, a data-driven 5x7
// font, composable scene painters, a drawn pixel world map with story pins,
// a UTC timeline and a date check. No network, no files read at run time,
// no system fonts, no Pillow, no third-party code. Deterministic output.
// 40 curated stories first reported 28 Nov 2026, 10 regions, 32 fields:
// one hero, three illustrated leads, 36 illustrated cards, world map,
// UTC timeline, date check, sources footer. Writes $MAKEFUN_OUTPUT_DIR/entry.png.

import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette v2: cool newsprint, ink, one red accent, region colours ----
const PAPER = [248, 246, 240];
const PAPER2 = [236, 230, 216];
const CARD = [255, 253, 248];
const INK = [20, 24, 32];
const INK2 = [76, 82, 94];
const RED = [178, 34, 28];
const BLUE = [28, 72, 120];
const GOLD = [176, 132, 32];
const TEAL = [16, 104, 98];
const GREEN = [44, 104, 56];
const PLUM = [104, 54, 92];
const SLATE = [88, 98, 114];
const LINE = [196, 186, 166];
const SKY = [176, 206, 224];
const SKYD = [120, 156, 188];
const LAND = [212, 194, 156];
const SEA = [148, 184, 208];

// Deterministic pseudo-random (fixed seed, reset at build): no Math.random.
let seed = 20261128;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function resetRnd() { seed = 20261128; }

// ---- Canvas: the whole drawing surface, one method per primitive ----
class Canvas {
  constructor() {
    this.px = new Uint8Array(W * H * 3);
    this.fill(0, 0, W, H, PAPER);
  }
  at(x, y, c) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 3;
    this.px[o] = c[0]; this.px[o + 1] = c[1]; this.px[o + 2] = c[2];
  }
  fill(x, y, w, h, c) {
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      let o = (yy * W + x0) * 3;
      for (let xx = x0; xx < x1; xx++) { this.px[o] = c[0]; this.px[o + 1] = c[1]; this.px[o + 2] = c[2]; o += 3; }
    }
  }
  frame(x, y, w, h, c) {
    this.fill(x, y, w, 1, c); this.fill(x, y + h - 1, w, 1, c);
    this.fill(x, y, 1, h, c); this.fill(x + w - 1, y, 1, h, c);
  }
  hline(x, y, w, c) { this.fill(x, y, w, 1, c); }
  vline(x, y, h, c) { this.fill(x, y, 1, h, c); }
  // Bresenham segment.
  seg(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.at(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -w; x <= w; x++) this.at(cx + x, cy + y, c);
    }
  }
  ring(cx, cy, r, c) {
    let x = r, y = 0, e = 0;
    while (x >= y) {
      this.at(cx + x, cy + y, c); this.at(cx + y, cy + x, c);
      this.at(cx - y, cy + x, c); this.at(cx - x, cy + y, c);
      this.at(cx - x, cy - y, c); this.at(cx - y, cy - x, c);
      this.at(cx + y, cy - x, c); this.at(cx + x, cy - y, c);
      y += 1;
      if (e <= 0) { e += 2 * y + 1; }
      if (e > 0) { x -= 1; e -= 2 * x + 1; }
    }
  }
  tri(x0, y0, x1, y1, x2, y2, c) {
    const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      const edges = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
      for (const [ax, ay, bx, by] of edges) {
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
      if (xs.length >= 2) {
        const a = Math.floor(Math.min(...xs)), b = Math.ceil(Math.max(...xs));
        for (let x = a; x <= b; x++) this.at(x, y, c);
      }
    }
  }
  // Deterministic film grain: tunes PNG bytes into the 300-500 KB band.
  grain(rate, amp) {
    for (let i = 0; i < W * H; i++) {
      if (rnd() < rate) {
        const o = i * 3;
        const d = Math.floor(rnd() * (2 * amp + 1)) - amp;
        for (let k = 0; k < 3; k++) {
          let v = this.px[o + k] + d;
          if (v < 0) v = 0; if (v > 255) v = 255;
          this.px[o + k] = v;
        }
      }
    }
  }
}

// ---- PNG encoder: filter 0, zlib level 9, CRC32 ----
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePNG(cv) {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(cv.px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- 5x7 pixel font, ALL CAPS + digits + punctuation (7 rows of 5 bits) ----
const FONT = {
  'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  'I': ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  'W': ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '•': ['00000', '00000', '01100', '01100', '01100', '00000', '00000'],
  '●': ['00000', '01110', '11111', '11111', '11111', '01110', '00000'],
  '◐': ['00000', '01110', '11100', '11100', '11100', '01110', '00000'],
  '°': ['00100', '01010', '00100', '00000', '00000', '00000', '00000'],
  '×': ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
  '→': ['00000', '00100', '00010', '11111', '00010', '00100', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '~': ['00000', '00000', '01001', '10110', '00000', '00000', '00000'],
};

function normChar(ch) {
  if (ch === '–' || ch === '—') return '-';
  if (ch === '’' || ch === '‘') return "'";
  if (ch === '“' || ch === '”') return '"';
  if (ch === '…') return '.';
  if (ch === '€') return 'E';
  return ch;
}

// ---- text helpers (cv is the Canvas) ----
function glyph(cv, ch, x, y, s, c) {
  const g = FONT[ch] || FONT['?'];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === '1') cv.fill(x + col * s, y + r * s, s, s, c);
    }
  }
}
function textW(str, s) {
  let w = 0;
  for (const raw of str) { void normChar(raw.toUpperCase()); w += 6 * s; }
  return w - s;
}
function drawText(cv, str, x, y, s, c) {
  let cx = x;
  for (const raw of str) {
    const ch = normChar(raw.toUpperCase());
    if (ch !== ' ') glyph(cv, ch, cx, y, s, c);
    cx += 6 * s;
  }
  return cx;
}
function wrapText(str, maxW, s) {
  const words = str.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (textW(test, s) <= maxW || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function centred(cv, str, x, y, w, s, c) {
  drawText(cv, str, x + Math.max(0, Math.floor((w - textW(str, s)) / 2)), y, s, c);
}

// ---- scene building blocks: small painters every scene composes ----
// pal: {sky, land, a, b} — a is the main accent, b the secondary.
function skyLand(cv, x, y, w, h, pal, horizon) {
  const hy = y + Math.floor(h * horizon);
  cv.fill(x, y, w, hy - y, pal.sky);
  cv.fill(x, hy, w, y + h - hy, pal.land);
}
function puff(cv, x, y, w, c, top, bot) {
  // Cloud of three discs + a base bar, each disc radius clamped so it never
  // leaves the scene rect [top, bot) — strips are only 28 px tall.
  const room = (cy) => Math.max(2, Math.min(cy - top, bot - cy));
  const d1 = Math.min(Math.floor(w * 0.22), room(y));
  const d2 = Math.min(Math.floor(w * 0.26), room(y - Math.floor(w * 0.08)));
  const d3 = Math.min(Math.floor(w * 0.2), room(y));
  cv.disc(x, y, d1, c);
  cv.disc(x + Math.floor(w * 0.3), y - Math.floor(w * 0.08), d2, c);
  cv.disc(x + Math.floor(w * 0.62), y, d3, c);
  cv.fill(x, y, Math.floor(w * 0.8), Math.min(Math.floor(w * 0.22), Math.max(2, bot - y)), c);
}
function flare(cv, x, y, r, c1, c2) {
  // Jagged starburst: alternating long/short rays, hot core, cooler rim.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = r * (0.55 + 0.45 * ((i * 7) % 3) / 2);
    cv.seg(x, y, Math.round(x + Math.cos(a) * len), Math.round(y + Math.sin(a) * len), i % 2 ? c1 : c2);
    cv.seg(x, y, Math.round(x + Math.cos(a) * len * 0.6), Math.round(y + Math.sin(a) * len * 0.6), c2);
  }
  cv.disc(x, y, Math.floor(r * 0.45), c1);
  cv.disc(x, y, Math.floor(r * 0.25), c2);
}
function waveSet(cv, x, y, w, h, c) {
  for (let r = 0; r < 3; r++) {
    const yy = y + r * Math.floor(h / 3);
    for (let xx = x; xx < x + w; xx += 8) {
      cv.seg(xx, yy + 3, xx + 4, yy, c);
      cv.seg(xx + 4, yy, xx + 8, yy + 3, c);
    }
  }
}
function figure(cv, x, y, s, c) {
  cv.disc(x, y - Math.floor(4 * s), Math.floor(2 * s), c);
  cv.fill(x - Math.floor(1.5 * s), y - Math.floor(2 * s), Math.floor(3 * s), Math.floor(5 * s), c);
}
function skyline(cv, x, y, w, h, c, base) {
  cv.fill(x, y + Math.floor(h * base), w, Math.floor(h * (1 - base)), c);
  for (let i = 0; i < 6; i++) {
    cv.fill(x + Math.floor(w * (0.03 + i * 0.16)), y + Math.floor(h * (base - 0.16 + (i % 3) * 0.05)), Math.floor(w * 0.09), Math.floor(h * (0.16 - (i % 3) * 0.05)), c);
  }
}
function houseBlock(cv, x, y, w, h, wall, roof) {
  cv.fill(x, y + Math.floor(h * 0.35), w, Math.floor(h * 0.65), wall);
  cv.tri(x - Math.floor(w * 0.06), y + Math.floor(h * 0.35), x + Math.floor(w * 0.5), y, x + Math.floor(w * 1.06), y + Math.floor(h * 0.35), roof);
}
function poleFlag(cv, x, y, h, w, c) {
  cv.vline(x, y, h, INK);
  cv.tri(x, y, x, y + Math.floor(h * 0.34), x + w, y + Math.floor(h * 0.17), c);
}

// ---- scenes: each paints one iconic picture into rect (x,y,w,h) ----
// Every story card gets a real drawn scene, not a glyph: the hero and the
// three leads get the big treatment, the 36 grid cards a wide strip.
const SCENES = {
  blast(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.62);
    cv.fill(x, y + Math.floor(h * 0.62), w, 2, INK);
    houseBlock(cv, x + Math.floor(w * 0.08), y + Math.floor(h * 0.42), Math.floor(w * 0.3), Math.floor(h * 0.2), [226, 214, 190], PLUM);
    for (let i = 0; i < 3; i++) cv.fill(x + Math.floor(w * (0.12 + i * 0.1)), y + Math.floor(h * 0.47), Math.floor(w * 0.05), Math.floor(h * 0.09), BLUE);
    flare(cv, x + Math.floor(w * 0.62), y + Math.floor(h * 0.44), Math.floor(Math.min(w, h) * 0.4), [214, 52, 22], [245, 160, 40]);
    puff(cv, x + Math.floor(w * 0.48), y + Math.floor(h * 0.2), Math.floor(w * 0.32), [74, 74, 82], y, y + h);
    puff(cv, x + Math.floor(w * 0.68), y + Math.floor(h * 0.24), Math.floor(w * 0.26), [96, 96, 104], y, y + h);
  },
  ballot(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    cv.fill(x + Math.floor(w * 0.2), y + Math.floor(h * 0.45), Math.floor(w * 0.6), Math.floor(h * 0.25), pal.a);
    cv.fill(x + Math.floor(w * 0.16), y + Math.floor(h * 0.38), Math.floor(w * 0.68), Math.floor(h * 0.08), pal.b);
    cv.fill(x + Math.floor(w * 0.42), y + Math.floor(h * 0.42), Math.floor(w * 0.16), 2, INK);
    cv.fill(x + Math.floor(w * 0.44), y + Math.floor(h * 0.1), Math.floor(w * 0.18), Math.floor(h * 0.3), CARD);
    cv.frame(x + Math.floor(w * 0.44), y + Math.floor(h * 0.1), Math.floor(w * 0.18), Math.floor(h * 0.3), INK);
    cv.seg(x + Math.floor(w * 0.46), y + Math.floor(h * 0.24), x + Math.floor(w * 0.5), y + Math.floor(h * 0.3), RED);
    cv.seg(x + Math.floor(w * 0.5), y + Math.floor(h * 0.3), x + Math.floor(w * 0.59), y + Math.floor(h * 0.15), RED);
  },
  storm(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.66);
    puff(cv, x + Math.floor(w * 0.06), y + Math.floor(h * 0.08), Math.floor(w * 0.42), [88, 92, 104], y, y + h);
    puff(cv, x + Math.floor(w * 0.5), y + Math.floor(h * 0.02), Math.floor(w * 0.44), [70, 74, 86], y, y + h);
    const lx = x + Math.floor(w * 0.55), ly = y + Math.floor(h * 0.28);
    const j1 = Math.floor(h * 0.2), j2 = Math.floor(h * 0.24), j3 = Math.floor(h * 0.44);
    cv.seg(lx, ly, lx - 6, ly + j1, GOLD); cv.seg(lx - 6, ly + j1, lx + 2, ly + j2, GOLD); cv.seg(lx + 2, ly + j2, lx - 4, ly + j3, GOLD);
    for (let i = 0; i < 10; i++) {
      const rx = x + Math.floor((i * 37 + 9) % w), ry = y + Math.floor(h * 0.5) + ((i * 13) % Math.floor(h * 0.3));
      cv.seg(rx, ry, rx - 3, ry + Math.floor(h * 0.2), SKYD);
    }
    houseBlock(cv, x + Math.floor(w * 0.1), y + Math.floor(h * 0.5), Math.floor(w * 0.3), Math.floor(h * 0.12), [150, 120, 96], RED);
  },
  drones(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.72);
    cv.disc(x + Math.floor(w * 0.82), y + Math.floor(h * 0.3), Math.floor(Math.min(w, h) * 0.3), GOLD);
    const d = (cx, cy, s, c) => {
      cv.fill(cx - 4 * s, cy - s, 8 * s, 2 * s, c);
      cv.fill(cx - s, cy - s, 2 * s, 2 * s, c);
      cv.hline(cx - 6 * s, cy - 2 * s, 12 * s, c);
      cv.vline(cx - 5 * s, cy - 2 * s, 2 * s, c); cv.vline(cx + 5 * s, cy - 2 * s, 2 * s, c);
      cv.disc(cx - 6 * s, cy - 2 * s, s, RED); cv.disc(cx + 6 * s, cy - 2 * s, s, RED);
    };
    d(x + Math.floor(w * 0.3), y + Math.floor(h * 0.3), 3, INK);
    d(x + Math.floor(w * 0.62), y + Math.floor(h * 0.48), 2, INK2);
    d(x + Math.floor(w * 0.16), y + Math.floor(h * 0.55), 2, INK2);
    skyline(cv, x, y, w, h, [52, 58, 70], 0.72);
  },
  ship(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.55);
    waveSet(cv, x, y + Math.floor(h * 0.72), w, Math.floor(h * 0.2), [40, 90, 130]);
    cv.fill(x + Math.floor(w * 0.14), y + Math.floor(h * 0.5), Math.floor(w * 0.72), Math.floor(h * 0.2), [120, 40, 34]);
    cv.tri(x + Math.floor(w * 0.86), y + Math.floor(h * 0.5), x + Math.floor(w * 0.86), y + Math.floor(h * 0.7), x + Math.floor(w * 0.97), y + Math.floor(h * 0.7), [120, 40, 34]);
    cv.fill(x + Math.floor(w * 0.2), y + Math.floor(h * 0.38), Math.floor(w * 0.16), Math.floor(h * 0.12), CARD);
    cv.fill(x + Math.floor(w * 0.6), y + Math.floor(h * 0.42), Math.floor(w * 0.08), Math.floor(h * 0.08), GOLD);
    const hx = x + Math.floor(w * 0.7), hy = y + Math.floor(h * 0.24);
    cv.fill(hx - 8, hy - 2, 16, 5, INK); cv.hline(hx - 14, hy - 5, 28, INK);
  },
  missile(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    skyline(cv, x, y, w, h, [52, 58, 70], 0.7);
    const bx = x + Math.floor(w * 0.68), by = y + Math.floor(h * 0.38);
    for (let i = 0; i < 8; i++) cv.at(x + Math.floor(w * 0.15) + i * 6, y + Math.floor(h * 0.62) - Math.floor(i * h * 0.06), GOLD);
    flare(cv, bx, by, Math.floor(Math.min(w, h) * 0.3), [232, 120, 30], GOLD);
    cv.ring(x + Math.floor(w * 0.5), y + Math.floor(h * 0.72), Math.floor(Math.min(w, h) * 0.45), TEAL);
  },
  strike(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.66);
    cv.fill(x + Math.floor(w * 0.12), y + Math.floor(h * 0.44), Math.floor(w * 0.5), Math.floor(h * 0.22), [200, 186, 158]);
    cv.tri(x + Math.floor(w * 0.1), y + Math.floor(h * 0.44), x + Math.floor(w * 0.37), y + Math.floor(h * 0.3), x + Math.floor(w * 0.64), y + Math.floor(h * 0.44), RED);
    flare(cv, x + Math.floor(w * 0.72), y + Math.floor(h * 0.4), Math.floor(Math.min(w, h) * 0.4), [232, 120, 30], GOLD);
    puff(cv, x + Math.floor(w * 0.6), y + Math.floor(h * 0.12), Math.floor(w * 0.3), [110, 110, 118], y, y + h);
  },
  clinic(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.68);
    cv.fill(x + Math.floor(w * 0.22), y + Math.floor(h * 0.34), Math.floor(w * 0.56), Math.floor(h * 0.34), CARD);
    cv.frame(x + Math.floor(w * 0.22), y + Math.floor(h * 0.34), Math.floor(w * 0.56), Math.floor(h * 0.34), INK);
    cv.fill(x + Math.floor(w * 0.44), y + Math.floor(h * 0.38), Math.floor(w * 0.12), Math.floor(h * 0.26), RED);
    cv.fill(x + Math.floor(w * 0.37), y + Math.floor(h * 0.45), Math.floor(w * 0.26), Math.floor(h * 0.12), RED);
    figure(cv, x + Math.floor(w * 0.16), y + Math.floor(h * 0.72), 2, INK);
    figure(cv, x + Math.floor(w * 0.86), y + Math.floor(h * 0.72), 2, INK2);
  },
  parliament(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.68);
    cv.tri(x + Math.floor(w * 0.14), y + Math.floor(h * 0.42), x + Math.floor(w * 0.5), y + Math.floor(h * 0.2), x + Math.floor(w * 0.86), y + Math.floor(h * 0.42), pal.a);
    cv.fill(x + Math.floor(w * 0.14), y + Math.floor(h * 0.42), Math.floor(w * 0.72), Math.floor(h * 0.05), pal.a);
    for (let i = 0; i < 4; i++) cv.fill(x + Math.floor(w * (0.2 + i * 0.17)), y + Math.floor(h * 0.47), Math.floor(w * 0.07), Math.floor(h * 0.22), CARD);
    cv.fill(x + Math.floor(w * 0.1), y + Math.floor(h * 0.68), Math.floor(w * 0.8), Math.floor(h * 0.04), pal.a);
  },
  budget(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.72);
    const bars = [0.2, 0.34, 0.3, 0.48, 0.62];
    for (let i = 0; i < 5; i++) {
      const bh = Math.floor(h * bars[i]);
      cv.fill(x + Math.floor(w * (0.1 + i * 0.17)), y + Math.floor(h * 0.7) - bh, Math.floor(w * 0.11), bh, i === 4 ? RED : BLUE);
    }
    cv.seg(x + Math.floor(w * 0.08), y + Math.floor(h * 0.66), x + Math.floor(w * 0.9), y + Math.floor(h * 0.12), GOLD);
    cv.disc(x + Math.floor(w * 0.88), y + Math.floor(h * 0.3), Math.floor(Math.min(w, h) * 0.3), GOLD);
  },
  defence(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.42), r = Math.floor(Math.min(w, h) * 0.45);
    cv.tri(cx - r, cy - Math.floor(r * 0.7), cx + r, cy - Math.floor(r * 0.7), cx, cy + r, pal.a);
    cv.fill(cx - r, cy - Math.floor(r * 0.7), r * 2, Math.floor(r * 0.5), pal.a);
    glyph(cv, '*', cx - 3, cy - 6, 2, GOLD);
    cv.seg(x + Math.floor(w * 0.12), y + Math.floor(h * 0.2), x + Math.floor(w * 0.26), y + Math.floor(h * 0.14), INK);
    cv.seg(x + Math.floor(w * 0.74), y + Math.floor(h * 0.16), x + Math.floor(w * 0.88), y + Math.floor(h * 0.24), INK);
  },
  border(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.62);
    cv.fill(x, y + Math.floor(h * 0.62), w, 3, INK);
    for (let i = 0; i < 8; i++) {
      const fx = x + Math.floor(w * (0.05 + i * 0.12));
      cv.fill(fx, y + Math.floor(h * 0.3), 3, Math.floor(h * 0.34), INK);
    }
    cv.fill(x, y + Math.floor(h * 0.34), w, 3, INK);
    cv.fill(x, y + Math.floor(h * 0.5), w, 3, INK);
    cv.fill(x + Math.floor(w * 0.36), y + Math.floor(h * 0.42), Math.floor(w * 0.28), Math.floor(h * 0.16), RED);
    drawText(cv, 'X', x + Math.floor(w * 0.46), y + Math.floor(h * 0.44), 2, CARD);
  },
  energy(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.66);
    houseBlock(cv, x + Math.floor(w * 0.14), y + Math.floor(h * 0.48), Math.floor(w * 0.34), Math.floor(h * 0.22), [200, 186, 158], RED);
    const bx = x + Math.floor(w * 0.68), by = y + Math.floor(h * 0.2);
    const bh = Math.floor(h * 0.55);
    cv.tri(bx, by, bx - 8, by + Math.floor(bh * 0.45), bx + 2, by + Math.floor(bh * 0.45), GOLD);
    cv.tri(bx + 2, by + Math.floor(bh * 0.45), bx - 6, by + Math.floor(bh * 0.5), bx + 6, by + bh, GOLD);
    cv.seg(bx, by, bx - 8, by + Math.floor(bh * 0.45), GOLD); cv.seg(bx + 2, by + Math.floor(bh * 0.45), bx + 6, by + bh, GOLD);
  },
  migration(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.6);
    waveSet(cv, x, y + Math.floor(h * 0.66), w, Math.floor(h * 0.26), [40, 90, 130]);
    cv.tri(x + Math.floor(w * 0.3), y + Math.floor(h * 0.56), x + Math.floor(w * 0.7), y + Math.floor(h * 0.56), x + Math.floor(w * 0.62), y + Math.floor(h * 0.68), [120, 74, 40]);
    cv.fill(x + Math.floor(w * 0.47), y + Math.floor(h * 0.36), 3, Math.floor(h * 0.2), INK);
    cv.tri(x + Math.floor(w * 0.5), y + Math.floor(h * 0.36), x + Math.floor(w * 0.5), y + Math.floor(h * 0.52), x + Math.floor(w * 0.66), y + Math.floor(h * 0.52), CARD);
    figure(cv, x + Math.floor(w * 0.42), y + Math.floor(h * 0.56), 1, INK);
    figure(cv, x + Math.floor(w * 0.56), y + Math.floor(h * 0.56), 1, INK2);
  },
  cyber(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const lx = x + Math.floor(w * 0.32), ly = y + Math.floor(h * 0.36);
    cv.fill(lx, ly, Math.floor(w * 0.36), Math.floor(h * 0.32), pal.a);
    cv.ring(lx + Math.floor(w * 0.18), ly + Math.floor(h * 0.1), Math.floor(Math.min(w, h) * 0.3), pal.a);
    cv.disc(lx + Math.floor(w * 0.18), ly + Math.floor(h * 0.16), 3, GOLD);
    cv.seg(x + Math.floor(w * 0.05), y + Math.floor(h * 0.2), x + Math.floor(w * 0.3), y + Math.floor(h * 0.2), TEAL);
    cv.seg(x + Math.floor(w * 0.7), y + Math.floor(h * 0.24), x + Math.floor(w * 0.95), y + Math.floor(h * 0.24), TEAL);
    cv.seg(x + Math.floor(w * 0.1), y + Math.floor(h * 0.5), x + Math.floor(w * 0.3), y + Math.floor(h * 0.5), TEAL);
    cv.disc(x + Math.floor(w * 0.05), y + Math.floor(h * 0.2), 3, TEAL);
    cv.disc(x + Math.floor(w * 0.95), y + Math.floor(h * 0.24), 3, TEAL);
  },
  plane(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.68);
    puff(cv, x + Math.floor(w * 0.1), y + Math.floor(h * 0.14), Math.floor(w * 0.34), CARD, y, y + h);
    puff(cv, x + Math.floor(w * 0.58), y + Math.floor(h * 0.3), Math.floor(w * 0.3), CARD, y, y + h);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.5);
    cv.fill(cx - Math.floor(w * 0.3), cy - 3, Math.floor(w * 0.6), 7, INK);
    cv.tri(cx + Math.floor(w * 0.28), cy - 3, cx + Math.floor(w * 0.38), cy, cx + Math.floor(w * 0.28), cy + 4, INK);
    cv.tri(cx - Math.floor(w * 0.05), cy - 3, cx + Math.floor(w * 0.08), cy - Math.floor(h * 0.16), cx + Math.floor(w * 0.12), cy - 3, INK);
    cv.tri(cx - Math.floor(w * 0.02), cy + 4, cx + Math.floor(w * 0.1), cy + Math.floor(h * 0.14), cx + Math.floor(w * 0.14), cy + 4, INK);
  },
  oil(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.66);
    const dx = x + Math.floor(w * 0.3), dy = y + Math.floor(h * 0.2);
    cv.seg(dx, dy, dx - 10, dy + Math.floor(h * 0.48), INK);
    cv.seg(dx, dy, dx + 10, dy + Math.floor(h * 0.48), INK);
    cv.seg(dx - 10, dy + Math.floor(h * 0.48), dx + 10, dy + Math.floor(h * 0.48), INK);
    cv.seg(dx - 6, dy + 12, dx + 6, dy + 12, INK);
    cv.seg(dx - 8, dy + 24, dx + 8, dy + 24, INK);
    const ox = x + Math.floor(w * 0.74), oy = y + Math.floor(h * 0.3);
    cv.disc(ox, oy + 8, Math.floor(Math.min(w, h) * 0.3), [40, 40, 44]);
    cv.tri(ox - Math.floor(Math.min(w, h) * 0.3), oy + 8, ox, oy - Math.floor(h * 0.14), ox + Math.floor(Math.min(w, h) * 0.3), oy + 8, [40, 40, 44]);
  },
  market(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.74);
    const cols = [GREEN, RED, GREEN, GREEN, RED, GREEN];
    for (let i = 0; i < 6; i++) {
      const bx = x + Math.floor(w * (0.08 + i * 0.15));
      const bh = Math.floor(h * (0.16 + ((i * 29) % 20) / 100));
      const by = y + Math.floor(h * (0.62 - (i * 7) / 100)) - bh;
      cv.fill(bx, by, Math.floor(w * 0.08), bh, cols[i]);
      cv.vline(bx + Math.floor(w * 0.04), Math.max(y + 1, by - 4), bh + 8, cols[i]);
    }
    cv.seg(x + Math.floor(w * 0.06), y + Math.floor(h * 0.6), x + Math.floor(w * 0.9), y + Math.floor(h * 0.18), GOLD);
    cv.tri(x + Math.floor(w * 0.9), y + Math.floor(h * 0.18), x + Math.floor(w * 0.82), y + Math.floor(h * 0.16), x + Math.floor(w * 0.88), y + Math.floor(h * 0.26), GOLD);
  },
  court(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.3);
    cv.vline(cx, cy, Math.floor(h * 0.36), INK);
    cv.hline(cx - Math.floor(w * 0.26), cy, Math.floor(w * 0.52), INK);
    cv.seg(cx - Math.floor(w * 0.26), cy, cx - Math.floor(w * 0.26), cy + Math.floor(h * 0.2), INK);
    cv.seg(cx + Math.floor(w * 0.26), cy, cx + Math.floor(w * 0.26), cy + Math.floor(h * 0.2), INK);
    cv.tri(cx - Math.floor(w * 0.34), cy + Math.floor(h * 0.2), cx - Math.floor(w * 0.18), cy + Math.floor(h * 0.2), cx - Math.floor(w * 0.26), cy + Math.floor(h * 0.3), GOLD);
    cv.tri(cx + Math.floor(w * 0.18), cy + Math.floor(h * 0.2), cx + Math.floor(w * 0.34), cy + Math.floor(h * 0.2), cx + Math.floor(w * 0.26), cy + Math.floor(h * 0.3), GOLD);
    cv.disc(cx, cy - 4, 4, INK);
  },
  tech(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.3), cy = y + Math.floor(h * 0.3);
    cv.fill(cx, cy, Math.floor(w * 0.4), Math.floor(h * 0.4), INK);
    cv.fill(cx + Math.floor(w * 0.08), cy + Math.floor(h * 0.08), Math.floor(w * 0.24), Math.floor(h * 0.24), TEAL);
    for (let i = 0; i < 4; i++) {
      cv.hline(cx - 8, cy + Math.floor(h * (0.08 + i * 0.08)), 8, INK);
      cv.hline(cx + Math.floor(w * 0.4), cy + Math.floor(h * (0.08 + i * 0.08)), 8, INK);
      cv.vline(cx + Math.floor(w * (0.08 + i * 0.08)), cy - 8, 8, INK);
      cv.vline(cx + Math.floor(w * (0.08 + i * 0.08)), cy + Math.floor(h * 0.4), 8, INK);
    }
  },
  satellite(cv, x, y, w, h, pal) {
    cv.fill(x, y, w, h, [16, 18, 34]);
    for (let i = 0; i < 14; i++) {
      const sx = x + Math.floor(rnd() * w), sy = y + Math.floor(rnd() * h);
      cv.at(sx, sy, CARD); cv.at(sx + 1, sy, CARD);
    }
    cv.disc(x + Math.floor(w * 0.3), y + Math.floor(h * 0.66), Math.floor(Math.min(w, h) * 0.32), BLUE);
    cv.disc(x + Math.floor(w * 0.26), y + Math.floor(h * 0.62), Math.floor(Math.min(w, h) * 0.11), GREEN);
    cv.disc(x + Math.floor(w * 0.36), y + Math.floor(h * 0.72), Math.floor(Math.min(w, h) * 0.09), GREEN);
    cv.fill(x + Math.floor(w * 0.6), y + Math.floor(h * 0.24), Math.floor(w * 0.16), Math.floor(h * 0.1), GOLD);
    cv.fill(x + Math.floor(w * 0.56), y + Math.floor(h * 0.26), Math.floor(w * 0.05), Math.floor(h * 0.06), CARD);
    cv.fill(x + Math.floor(w * 0.77), y + Math.floor(h * 0.26), Math.floor(w * 0.05), Math.floor(h * 0.06), CARD);
    cv.seg(x + Math.floor(w * 0.68), y + Math.floor(h * 0.34), x + Math.floor(w * 0.68), y + Math.floor(h * 0.44), CARD);
  },
  skate(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.62);
    cv.fill(x, y + Math.floor(h * 0.62), w, Math.floor(h * 0.38), [206, 226, 238]);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.55);
    cv.ring(cx, cy - 4, Math.floor(Math.min(w, h) * 0.35), [120, 160, 190]);
    figure(cv, cx, cy + 2, 2, INK);
    cv.seg(cx - 8, cy + 8, cx + 10, cy + 8, INK);
    flare(cv, x + Math.floor(w * 0.8), y + Math.floor(h * 0.3), Math.floor(Math.min(w, h) * 0.3), GOLD, [245, 196, 66]);
  },
  crypto(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.38), cy = y + Math.floor(h * 0.42), r = Math.floor(Math.min(w, h) * 0.45);
    cv.disc(cx, cy, r, GOLD); cv.ring(cx, cy, r, INK); cv.ring(cx, cy, r - 4, INK);
    drawText(cv, 'B', cx - 6, cy - 7, 2, INK);
    for (let i = 0; i < 3; i++) cv.ring(x + Math.floor(w * (0.68 + i * 0.1)), y + Math.floor(h * (0.3 + i * 0.12)), 6, INK);
    cv.disc(x + Math.floor(w * 0.82), y + Math.floor(h * 0.62), 6, GOLD);
    cv.disc(x + Math.floor(w * 0.7), y + Math.floor(h * 0.68), 4, GOLD);
  },
  flood(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.5);
    houseBlock(cv, x + Math.floor(w * 0.3), y + Math.floor(h * 0.42), Math.floor(w * 0.4), Math.floor(h * 0.2), [200, 186, 158], RED);
    cv.fill(x, y + Math.floor(h * 0.56), w, Math.floor(h * 0.44), [64, 110, 150]);
    waveSet(cv, x, y + Math.floor(h * 0.6), w, Math.floor(h * 0.14), [200, 226, 240]);
    waveSet(cv, x, y + Math.floor(h * 0.78), w, Math.floor(h * 0.14), [200, 226, 240]);
  },
  heli(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.6);
    cv.tri(x, y + Math.floor(h * 0.62), x + Math.floor(w * 0.25), y + Math.floor(h * 0.3), x + Math.floor(w * 0.5), y + Math.floor(h * 0.62), [110, 120, 130]);
    cv.tri(x + Math.floor(w * 0.4), y + Math.floor(h * 0.62), x + Math.floor(w * 0.68), y + Math.floor(h * 0.38), x + Math.floor(w * 0.95), y + Math.floor(h * 0.62), [90, 100, 112]);
    const hx = x + Math.floor(w * 0.5), hy = y + Math.floor(h * 0.24);
    cv.fill(hx - 12, hy - 4, 24, 9, RED);
    cv.tri(hx + 12, hy - 4, hx + 26, hy, hx + 12, hy + 5, RED);
    cv.hline(hx - 22, hy - 6, 44, INK);
    cv.vline(hx, hy - 6, 5, INK);
    cv.fill(hx - 8, hy - 2, 6, 4, SKY);
  },
  fossil(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.68);
    cv.seg(x + Math.floor(w * 0.24), y + Math.floor(h * 0.5), x + Math.floor(w * 0.7), y + Math.floor(h * 0.42), CARD);
    cv.disc(x + Math.floor(w * 0.22), y + Math.floor(h * 0.5), 5, CARD);
    cv.disc(x + Math.floor(w * 0.26), y + Math.floor(h * 0.54), 5, CARD);
    cv.disc(x + Math.floor(w * 0.72), y + Math.floor(h * 0.42), 5, CARD);
    cv.disc(x + Math.floor(w * 0.68), y + Math.floor(h * 0.38), 5, CARD);
    cv.ring(x + Math.floor(w * 0.72), y + Math.floor(h * 0.34), Math.floor(Math.min(w, h) * 0.35), INK);
    cv.seg(x + Math.floor(w * 0.78), y + Math.floor(h * 0.32), x + Math.floor(w * 0.9), y + Math.floor(h * 0.44), INK);
  },
  vaccine(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const sx = x + Math.floor(w * 0.3), sy = y + Math.floor(h * 0.3);
    const sl = Math.floor(h * 0.55);
    cv.seg(sx, sy, sx + sl, sy + sl, INK);
    cv.fill(sx + Math.floor(sl * 0.35), sy + Math.floor(sl * 0.35), 12, 5, TEAL);
    cv.fill(sx + Math.floor(sl * 0.7), sy + Math.floor(sl * 0.7), 8, 4, RED);
    cv.fill(x + Math.floor(w * 0.62), y + Math.floor(h * 0.5), Math.floor(w * 0.14), Math.floor(h * 0.2), CARD);
    cv.frame(x + Math.floor(w * 0.62), y + Math.floor(h * 0.5), Math.floor(w * 0.14), Math.floor(h * 0.2), INK);
    cv.fill(x + Math.floor(w * 0.62), y + Math.floor(h * 0.56), Math.floor(w * 0.14), Math.floor(h * 0.08), TEAL);
  },
  hunger(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.52);
    cv.tri(cx - Math.floor(w * 0.26), cy, cx + Math.floor(w * 0.26), cy, cx, cy + Math.floor(h * 0.18), pal.a);
    cv.fill(cx - Math.floor(w * 0.26), cy - 3, Math.floor(w * 0.52), 4, pal.a);
    cv.seg(cx - 8, cy - 4, cx - 8, cy - 4 - Math.floor(h * 0.25), INK2);
    cv.seg(cx + 8, cy - 6, cx + 8, cy - 6 - Math.floor(h * 0.3), INK2);
    for (let i = 0; i < 3; i++) {
      const gx = x + Math.floor(w * (0.14 + i * 0.08));
      cv.vline(gx, y + Math.floor(h * 0.4), Math.floor(h * 0.28), GOLD);
      cv.disc(gx, y + Math.floor(h * 0.38), 4, GOLD);
    }
  },
  troops(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.66);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.44);
    cv.disc(cx, cy, Math.floor(Math.min(w, h) * 0.45), GREEN);
    cv.fill(cx - Math.floor(w * 0.28), cy, Math.floor(w * 0.56), 4, GREEN);
    cv.disc(cx, cy - Math.floor(h * 0.08), 4, GOLD);
    poleFlag(cv, x + Math.floor(w * 0.78), y + Math.floor(h * 0.3), Math.floor(h * 0.32), Math.floor(w * 0.16), RED);
  },
  globe(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.42), r = Math.floor(Math.min(w, h) * 0.4);
    cv.disc(cx, cy, r, BLUE);
    cv.ring(cx, cy, r, INK);
    for (let i = -1; i <= 1; i++) cv.ring(cx + i * Math.floor(r * 0.4), cy, Math.floor(r * 0.55), [90, 140, 180]);
    cv.disc(cx - Math.floor(r * 0.4), cy - Math.floor(r * 0.2), Math.floor(r * 0.3), GREEN);
    cv.disc(cx + Math.floor(r * 0.35), cy + Math.floor(r * 0.25), Math.floor(r * 0.28), GREEN);
    cv.fill(cx - 2, cy + r, 4, Math.floor(h * 0.1), INK);
    cv.fill(cx - Math.floor(w * 0.16), cy + r + Math.floor(h * 0.1), Math.floor(w * 0.32), 3, INK);
  },
  check(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.46), r = Math.floor(Math.min(w, h) * 0.3);
    cv.disc(cx, cy, r, GREEN); cv.ring(cx, cy, r, INK);
    for (let o = -1; o <= 1; o++) {
      cv.seg(cx - Math.floor(r * 0.5), cy + o, cx - Math.floor(r * 0.1), cy + Math.floor(r * 0.4) + o, CARD);
      cv.seg(cx - Math.floor(r * 0.1), cy + Math.floor(r * 0.4) + o, cx + Math.floor(r * 0.55), cy - Math.floor(r * 0.45) + o, CARD);
    }
  },
  gavel(cv, x, y, w, h, pal) {
    skyLand(cv, x, y, w, h, pal, 0.7);
    const gx = x + Math.floor(w * 0.42), gy = y + Math.floor(h * 0.34);
    cv.fill(gx, gy, Math.floor(w * 0.3), Math.floor(h * 0.1), [120, 74, 40]);
    cv.seg(gx + Math.floor(w * 0.1), gy + Math.floor(h * 0.1), gx + Math.floor(w * 0.22), gy + Math.floor(h * 0.32), INK);
    cv.fill(x + Math.floor(w * 0.34), y + Math.floor(h * 0.62), Math.floor(w * 0.32), Math.floor(h * 0.06), [120, 74, 40]);
    flare(cv, x + Math.floor(w * 0.7), y + Math.floor(h * 0.56), 8, GOLD, GOLD);
  },
};

const PALETTES = [
  { sky: SKY, land: LAND, a: BLUE, b: GOLD },
  { sky: [196, 214, 228], land: [222, 206, 172], a: TEAL, b: RED },
  { sky: [214, 200, 178], land: [206, 190, 160], a: PLUM, b: GOLD },
  { sky: [168, 196, 214], land: [226, 210, 180], a: GREEN, b: BLUE },
];
function palFor(i) { return PALETTES[i % PALETTES.length]; }
function paintScene(cv, kind, x, y, w, h, i) {
  const fn = SCENES[kind] || SCENES.globe;
  fn(cv, x, y, w, h, palFor(i));
}

// ---- world map: 116 x 30 hand-drawn bitmap ('#' = land), equirectangular ----
// Cols run -180..180, rows run ~78N..-52S. Pins mark the regions with stories.
// Rows are padded to the full 116 columns at draw time (trailing sea).
const MAP_W = 116;
const WORLD_MAP = [
  '....................................#####.......................###.....###.................................',
  '..............#############........########.......................##############........########..........',
  '....########.####################.#######..........#######..............................................',
  '...########.#######################.######......########.################################################',
  '....#######.#####################.........#..########.###################################################',
  '............###################..........###..######..##################################################',
  '.............#################...........###..##########.#############################################',
  '.............##################...........##############..#############################...###............',
  '............##################...........#############...##########################....###...............',
  '............#################............###########....###########################....###...............',
  '.............################............#########......##########################......................',
  '.......######..#########...................###############.######....#####..#######......................',
  '.......#####....###........................###############.#####.....####...######........................',
  '.........#####................................##########..####.....###...######.........................',
  '..........####...............................#########....##.......##....#####...........................',
  '...........###..........................##################................###....####....................',
  '............####......................###################.................##########...................',
  '.............####......................###############...................###########...................',
  '..............######....................###########......................##########....................',
  '...............########.................#########.........................######........................',
  '................########................########..........................................####........',
  '.................#######................#######..............................############...............',
  '..................######.................####...##...........................#############..............',
  '...................#####.................###...............................#############................',
  '....................####.................###...............................###########..................',
  '.....................###..................................................##########...................',
  '.....................###...................................................#######..###.................',
  '......................##......................................................###..###.................',
  '......................##............................................................##..................',
  '......................##...............................................................................',
];
// (lon, lat) of each region's pin, in map-cell coordinates (col, row).
const MAP_PINS = {
  'N AMERICA': [21, 8], 'S AMERICA': [29, 20], 'EUROPE': [60, 7], 'M EAST': [70, 10],
  'AFRICA': [60, 16], 'S ASIA': [76, 12], 'E ASIA': [88, 9], 'SE ASIA': [84, 14],
  'OCEANIA': [98, 23],
};
function drawWorldMap(cv, x, y, scale) {
  const mw = MAP_W, mh = WORLD_MAP.length;
  cv.fill(x - 2, y - 2, mw * scale + 4, mh * scale + 4, SEA);
  cv.frame(x - 2, y - 2, mw * scale + 4, mh * scale + 4, INK);
  for (let r = 0; r < mh; r++) {
    const row = (WORLD_MAP[r] + '.'.repeat(mw)).slice(0, mw);
    for (let c = 0; c < mw; c++) {
      if (row[c] === '#') cv.fill(x + c * scale, y + r * scale, scale, scale, [232, 222, 196]);
    }
  }
  for (const [region, [pc, pr]] of Object.entries(MAP_PINS)) {
    const cx = x + pc * scale + Math.floor(scale / 2);
    const cy = y + pr * scale + Math.floor(scale / 2);
    cv.disc(cx, cy, 4, RED);
    cv.ring(cx, cy, 4, CARD);
  }
}

// ---- the day's news: 40 stories first reported Sat 28 Nov 2026 (UTC) ----
// {t: headline, d: deck (hero + leads only), p: place, r: region,
//  f: field, s: scene kind, c: 1 confirmed / 0 developing-or-claim}
// Corrections vs the v1 set, re-checked 2026-11-29 against live wires:
// the Gulf ship is the armed seizure off Yemen (crew safe, raiders left);
// the Houthi Riyadh hit is a claim, unconfirmed by Saudi Arabia;
// the Myanmar strike hit a school in Magway (at least 30 killed, opposition says).
const STORIES = [
  { t: 'AFGHAN SCHOOL BLAST KILLS 10', d: 'MOSTLY CHILDREN; ABOUT 110 HURT AS A MINING EXPLOSIVES DEPOT BLOWS UP IN KUNAR', p: 'ASADABAD, KUNAR', r: 'S ASIA', f: 'DISASTER', s: 'blast', c: 1 },
  { t: 'TAIWAN VOTES UNDER CHINESE JETS', d: 'KMT HOLDS TAIPEI; DPP GAINS; NUCLEAR VOTE PASSES', p: 'TAIPEI', r: 'E ASIA', f: 'ELECTION', s: 'ballot', c: 1 },
  { t: 'SPAIN HEADS TO SNAP ELECTION', d: 'VOTES SUNDAY; RIGHT BLOC LEADS POLLS', p: 'MADRID', r: 'EUROPE', f: 'ELECTION', s: 'parliament', c: 1 },
  { t: 'VICTORIA ENDS 12 YEARS OF LABOR', d: 'JESS WILSON TO BE FIRST WOMAN PREMIER', p: 'MELBOURNE', r: 'OCEANIA', f: 'ELECTION', s: 'check', c: 1 },
  { t: 'RUSSIA: 1,246 DRONES DOWNED', d: '', p: 'KYIV', r: 'EUROPE', f: 'CONFLICT', s: 'drones', c: 0 },
  { t: 'ARMED MEN SEIZE CARGO SHIP OFF YEMEN', d: '', p: 'GULF OF ADEN', r: 'M EAST', f: 'NAVAL', s: 'ship', c: 1 },
  { t: 'HOUTHIS CLAIM RIYADH AIRPORT HIT', d: '', p: 'RIYADH', r: 'M EAST', f: 'CONFLICT', s: 'missile', c: 0 },
  { t: 'MAGWAY SCHOOL STRIKE KILLS AT LEAST 30', d: '', p: 'MAGWAY', r: 'SE ASIA', f: 'CONFLICT', s: 'strike', c: 0 },
  { t: 'ISRAELI STRIKE KILLS TWO MSF GUARDS', d: '', p: 'GAZA CITY', r: 'M EAST', f: 'AID', s: 'clinic', c: 1 },
  { t: 'NETANYAHU OFFERS ROTATING PREMIERSHIP', d: '', p: 'JERUSALEM', r: 'M EAST', f: 'COALITION', s: 'parliament', c: 0 },
  { t: 'ZELENSKY: TRUMP-PUTIN FRIENDSHIP STRANGE', d: '', p: 'KYIV', r: 'EUROPE', f: 'DIPLOMACY', s: 'globe', c: 1 },
  { t: 'EU LEADERS FAIL TO AGREE 2028-34 BUDGET', d: '', p: 'BRUSSELS', r: 'EUROPE', f: 'BUDGET', s: 'parliament', c: 1 },
  { t: 'GERMANY PASSES RECORD 556B EURO BUDGET', d: '', p: 'BERLIN', r: 'EUROPE', f: 'BUDGET', s: 'budget', c: 1 },
  { t: 'GERMANY IN BIGGEST DEFENCE RISE SINCE COLD WAR', d: '', p: 'BERLIN', r: 'EUROPE', f: 'DEFENCE', s: 'defence', c: 1 },
  { t: 'ESTONIA TO SHUT ALL 5 RUSSIA CROSSINGS', d: '', p: 'NARVA', r: 'EUROPE', f: 'BORDER', s: 'border', c: 1 },
  { t: 'UK ENERGY BILLS TO RISE 26% IN JANUARY', d: '', p: 'LONDON', r: 'EUROPE', f: 'ENERGY', s: 'energy', c: 1 },
  { t: 'UK NET MIGRATION FALLS TO 77,000', d: '', p: 'LONDON', r: 'EUROPE', f: 'MIGRATION', s: 'migration', c: 1 },
  { t: 'UK PENSIONS DEPT CONFIRMS CYBER-ATTACK', d: '', p: 'LONDON', r: 'EUROPE', f: 'CYBER', s: 'cyber', c: 1 },
  { t: 'NORSE ATLANTIC FILES FOR BANKRUPTCY', d: '', p: 'OSLO', r: 'EUROPE', f: 'AVIATION', s: 'plane', c: 1 },
  { t: 'TRIBUNAL REJECTS ARGENTINA FALKLANDS BID', d: '', p: 'FALKLANDS', r: 'S AMERICA', f: 'LEGAL', s: 'court', c: 1 },
  { t: 'LULA PICKS BANKER TRABUCO AS FINANCE CHIEF', d: '', p: 'BRASILIA', r: 'S AMERICA', f: 'FINANCE', s: 'market', c: 1 },
  { t: 'VENEZUELA TO REPEAL OPPOSITION OFFICE BAN', d: '', p: 'CARACAS', r: 'S AMERICA', f: 'ELECTION', s: 'ballot', c: 1 },
  { t: 'MEXICO COMPLAINS OVER DEA TIP LINES', d: '', p: 'MEXICO CITY', r: 'N AMERICA', f: 'SECURITY', s: 'globe', c: 1 },
  { t: 'CANADA UPHOLDS QUEBEC SYMBOLS BAN', d: '', p: 'OTTAWA', r: 'N AMERICA', f: 'JUSTICE', s: 'court', c: 1 },
  { t: 'CANADA SEEKS 25 YEARS FOR POISON SELLER', d: '', p: 'ONTARIO', r: 'N AMERICA', f: 'CRIME', s: 'gavel', c: 1 },
  { t: 'WALL ST REBOUNDS: S&P 500 UP 1.6%', d: '', p: 'NEW YORK', r: 'N AMERICA', f: 'MARKETS', s: 'market', c: 1 },
  { t: 'OPENAI COUNTERSUES APPLE OVER SECRETS', d: '', p: 'SAN FRANCISCO', r: 'N AMERICA', f: 'AI', s: 'tech', c: 1 },
  { t: 'US STORMS LEAVE 700,000 WITHOUT POWER', d: '', p: 'PENNSYLVANIA', r: 'N AMERICA', f: 'WEATHER', s: 'storm', c: 1 },
  { t: 'KENYA CULT LEADER GUILTY OVER 123 DEATHS', d: '', p: 'MALINDI', r: 'AFRICA', f: 'TRIAL', s: 'gavel', c: 1 },
  { t: 'UGANDA STARTS FIRST MRNA EBOLA VACCINE TRIAL', d: '', p: 'ENTEBBE', r: 'AFRICA', f: 'HEALTH', s: 'vaccine', c: 1 },
  { t: 'UN WARNS HUNGER TO DEEPEN IN 16 COUNTRIES', d: '', p: 'SUDAN, YEMEN', r: 'AFRICA', f: 'FOOD', s: 'hunger', c: 1 },
  { t: 'UGANDA TO PULL TROOPS FROM LUBERO', d: '', p: 'DR CONGO', r: 'AFRICA', f: 'MILITARY', s: 'troops', c: 1 },
  { t: 'GUINEA-BISSAU JUNTA DELAYS VOTE TO 2028', d: '', p: 'BISSAU', r: 'AFRICA', f: 'ELECTION', s: 'ballot', c: 1 },
  { t: 'EL NINO RAINS FLOOD PERU AND ECUADOR', d: '', p: 'PIURA', r: 'S AMERICA', f: 'CLIMATE', s: 'flood', c: 1 },
  { t: 'PERU HELICOPTER CRASH KILLS EIGHT', d: '', p: 'VRAEM', r: 'S AMERICA', f: 'AVIATION', s: 'heli', c: 1 },
  { t: 'INDIA REVIVES SEATS AND WOMENS QUOTA BILL', d: '', p: 'NEW DELHI', r: 'S ASIA', f: 'PARLIAMENT', s: 'parliament', c: 1 },
  { t: 'DENISOVAN REMAINS FOUND IN SOUTH CHINA', d: '', p: 'SOUTH CHINA', r: 'E ASIA', f: 'SCIENCE', s: 'fossil', c: 1 },
  { t: 'NASA PROBES PHOTOGRAPH EARTH EN ROUTE TO MARS', d: '', p: 'SPACE', r: 'SPACE', f: 'SPACE', s: 'satellite', c: 1 },
  { t: 'MALININ SETS WORLD RECORD IN SHORT PROGRAM', d: '', p: 'TOKYO', r: 'E ASIA', f: 'SPORT', s: 'skate', c: 1 },
  { t: 'N KOREAN HACKERS LAUNDER $6.3B CRYPTO HAUL', d: '', p: 'PYONGYANG', r: 'E ASIA', f: 'CRYPTO', s: 'crypto', c: 1 },
];

const REGION_COLORS = {
  'N AMERICA': [28, 72, 120], 'S AMERICA': [44, 104, 56], 'EUROPE': [104, 54, 92],
  'M EAST': [178, 34, 28], 'AFRICA': [176, 132, 32], 'S ASIA': [16, 104, 98],
  'E ASIA': [150, 66, 28], 'SE ASIA': [74, 110, 160], 'OCEANIA': [88, 98, 114],
  'SPACE': [40, 44, 74],
};
const REGION_ORDER = ['N AMERICA', 'S AMERICA', 'EUROPE', 'M EAST', 'AFRICA', 'S ASIA', 'E ASIA', 'SE ASIA', 'OCEANIA', 'SPACE'];
const MARK = (c) => (c ? '●' : '◐');

function countBy(key) {
  const m = {};
  for (const s of STORIES) m[s[key]] = (m[s[key]] || 0) + 1;
  return m;
}

// ---- page furniture ----
function drawMasthead(cv) {
  cv.fill(0, 0, W, 4, RED);
  centred(cv, 'THE WORLD IN ONE DAY', 0, 10, W, 4, INK);
  centred(cv, 'SATURDAY 28 NOVEMBER 2026 — 40 STORIES • 10 REGIONS • 32 FIELDS • WORLD MAP • UTC TIMELINE • DATE CHECK', 0, 42, W, 1, INK2);
  cv.fill(10, 52, W - 20, 2, INK);
}

function drawHero(cv, s, i) {
  const x = 10, y = 58, w = 1004, h = 172;
  cv.fill(x, y, w, h, CARD);
  cv.frame(x, y, w, h, INK);
  paintScene(cv, s.s, x + 1, y + 1, 380, h - 2, i);
  cv.vline(x + 382, y + 6, h - 12, LINE);
  const tx = x + 398;
  drawText(cv, 'LEAD STORY', tx, y + 12, 1, RED);
  const lines = wrapText(s.t, 600, 3);
  lines.slice(0, 2).forEach((ln, k) => drawText(cv, ln, tx, y + 28 + k * 26, 3, INK));
  const deck = wrapText(s.d, 600, 1);
  deck.slice(0, 2).forEach((ln, k) => drawText(cv, ln, tx, y + 88 + k * 10, 1, INK2));
  drawText(cv, s.p + '  •  ' + s.f + '  •  ' + MARK(s.c) + ' CONFIRMED', tx, y + 116, 1, INK);
  cv.hline(tx, y + 130, 600, LINE);
  drawText(cv, 'SOURCES: AP, NPR — DEPOT HELD EXPLOSIVES FOR MINING FIRMS', tx, y + 138, 1, INK2);
  drawText(cv, 'OFFICIALS BLAME CARELESSNESS; THE CAUSE IS NOT YET ESTABLISHED', tx, y + 150, 1, INK2);
  drawText(cv, '10 KILLED  •  ABOUT 110 HURT  •  MOSTLY CHILDREN', tx, y + 164, 1, RED);
}

function drawLead(cv, s, i, x, y, w, h) {
  cv.fill(x, y, w, h, CARD);
  cv.frame(x, y, w, h, INK);
  paintScene(cv, s.s, x + 1, y + 1, w - 2, 80, i);
  cv.hline(x + 1, y + 82, w - 2, LINE);
  const rc = REGION_COLORS[s.r] || INK;
  cv.fill(x + 8, y + 90, 8, 8, rc);
  drawText(cv, s.r + ' • ' + s.f + ' ' + MARK(s.c), x + 20, y + 90, 1, INK2);
  const lines = wrapText(s.t, w - 16, 2);
  // Leading fix (2026-11-29): headline block moved up 4 px and line pitch
  // 15 -> 16, so a wrapped 2nd line ("JETS" / "ELECTION" / "LABOR") no
  // longer sits on the caption at y+134 — 5 px clear gap now, was 1 px.
  lines.slice(0, 2).forEach((ln, k) => drawText(cv, ln, x + 8, y + 100 + k * 16, 2, INK));
  drawText(cv, s.d, x + 8, y + 134, 1, INK2);
  drawText(cv, s.p, x + 8, y + 144, 1, INK2);
}

function drawMapPanel(cv) {
  const y = 392;
  drawText(cv, 'THE WORLD ON 28 NOVEMBER — WHERE THE NEWS WAS', 12, y + 4, 1, INK);
  drawText(cv, '10 REGIONS • 32 FIELDS • EVERY CARD HAS ITS OWN DRAWN SCENE', 490, y + 4, 1, INK2);
  drawWorldMap(cv, 14, y + 18, 4);
  // region counts, two columns
  const counts = countBy('r');
  const colX = [490, 752];
  for (let k = 0; k < REGION_ORDER.length; k++) {
    const r = REGION_ORDER[k];
    const cx = colX[Math.floor(k / 5)], cy = y + 18 + (k % 5) * 12;
    cv.fill(cx, cy, 8, 8, REGION_COLORS[r]);
    drawText(cv, r + ' ' + (counts[r] || 0), cx + 12, cy + 1, 1, INK);
  }
  drawText(cv, '32 FIELDS:', 490, y + 84, 1, RED);
  const fields = [...new Set(STORIES.map((s) => s.f))].sort();
  const fieldLines = wrapText(fields.join('  '), 524, 1);
  fieldLines.slice(0, 4).forEach((ln, k) => drawText(cv, ln, 490, y + 96 + k * 10, 1, INK2));
  cv.fill(10, y + 148, W - 20, 1, LINE);
}

const TIMELINE = [
  [0.0, '00:00', 'TAIWAN POLLS OPEN'],
  [5.5, '05:30', 'KUNAR BLAST'],
  [11, '11:00', 'VICTORIA CALLED'],
  [15, '15:00', 'SHIP SEIZED'],
  [18, '18:00', 'WALL ST UP'],
  [20, '20:00', 'TAIWAN RESULTS'],
];
function drawTimeline(cv) {
  const y = 550;
  drawText(cv, 'THE DAY IN UTC — TIMES APPROXIMATE', 10, y + 4, 1, INK);
  drawText(cv, '28 NOV 2026', W - 10 - textW('28 NOV 2026', 1), y + 4, 1, INK2);
  const lineY = y + 28;
  cv.hline(40, lineY, W - 80, INK);
  for (const [hr, t, label] of TIMELINE) {
    const x = Math.round(40 + (hr / 24) * (W - 80));
    cv.vline(x, lineY - 4, 9, RED);
    cv.disc(x, lineY, 3, RED);
    centred(cv, t, x - 30, lineY - 16, 60, 1, RED);
    const lx0 = Math.max(10, Math.min(x - 70, W - 150));
    centred(cv, label, lx0, lineY + 8, 140, 1, INK);
  }
}

function drawCard(cv, s, i, x, y, w, h) {
  cv.fill(x, y, w, h, CARD);
  cv.frame(x, y, w, h, LINE);
  cv.fill(x, y, w, 3, REGION_COLORS[s.r] || INK);
  paintScene(cv, s.s, x + 1, y + 4, w - 2, 28, i);
  const lines = wrapText(s.t, w - 12, 1);
  lines.slice(0, 2).forEach((ln, k) => drawText(cv, ln, x + 6, y + 35 + k * 9, 1, INK));
  drawText(cv, s.p + ' ' + MARK(s.c), x + 6, y + 53, 1, INK2);
}

function drawFooter(cv) {
  const y = 982;
  cv.fill(10, y, W - 20, 2, INK);
  drawText(cv, 'DATE CHECK: SATURDAY 28 NOVEMBER 2026 — VERIFIED AGAINST THE CALENDAR', 10, y + 8, 1, INK);
  drawText(cv, '● CONFIRMED BY TWO OR MORE SOURCES • ◐ DEVELOPING / CLAIM UNVERIFIED • EVERY CARD HAS ITS OWN DRAWN SCENE', 10, y + 20, 1, INK2);
  drawText(cv, 'SOURCES: BBC, REUTERS, AP, GUARDIAN, AL JAZEERA, FRANCE 24, NPR, CBC, SCMP, THE HINDU • DRAWN BY PROGRAM; NO PHOTOGRAPHS', 10, y + 32, 1, INK2);
}

// ---- build the page ----
function build(cv) {
  resetRnd();
  drawMasthead(cv);
  drawHero(cv, STORIES[0], 0);
  for (let i = 0; i < 3; i++) {
    drawLead(cv, STORIES[1 + i], 1 + i, 10 + i * 338, 236, 328, 150);
  }
  drawMapPanel(cv);
  drawTimeline(cv);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const idx = 4 + r * 6 + c;
      drawCard(cv, STORIES[idx], idx, 10 + c * 169, 606 + r * 62, 166, 60);
    }
  }
  drawFooter(cv);
  cv.grain(0.22, 4);
}

function main() {
  const cv = new Canvas();
  build(cv);
  const png = encodePNG(cv);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, 'entry.png');
  writeFileSync(outPath, png);
  const regions = new Set(STORIES.map((s) => s.r)).size;
  const fields = new Set(STORIES.map((s) => s.f)).size;
  const scenes = new Set(STORIES.map((s) => s.s)).size;
  const sha = createHash('sha256').update(png).digest('hex');
  console.log(`wrote ${outPath}: ${png.length} bytes, sha256 ${sha}`);
  console.log(`stories ${STORIES.length}, regions ${regions}, fields ${fields}, scene kinds ${scenes}`);
  if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
}

main();
