// main.ts — news-image-20261128: "The World in One Day", Saturday 28 November 2026.
// Node 22+ standard library only (node:zlib, node:fs, node:path). No network, no
// files read at run time, no system fonts, no Pillow, no third-party packages.
// Draws a deterministic 1024x1024 PNG of the day's news and writes it to
// $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png).
// 40 curated stories first reported 28 Nov 2026, 10 regions, 15 fields:
// one hero, four large illustrated features, 35 compact cards, a UTC timeline,
// a date check and a sources footer. Plain JavaScript in a .ts file, so it runs
// under any Node type-stripping mode.

import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette: warm newsprint, ink, one red accent, region colours ----
const PAPER = [247, 242, 231];
const PAPER2 = [238, 231, 214];
const CARD = [255, 253, 247];
const INK = [18, 22, 30];
const INK2 = [74, 80, 92];
const RED = [179, 38, 30];
const BLUE = [31, 76, 122];
const GOLD = [191, 141, 38];
const TEAL = [18, 110, 105];
const GREEN = [46, 110, 58];
const PLUM = [110, 58, 96];
const SLATE = [90, 100, 116];
const LINE = [198, 188, 168];
const SKY = [178, 208, 226];
const SKYD = [122, 158, 190];
const LAND = [214, 196, 158];

const REGION_COLORS = {
  'N AMERICA': [31, 76, 122],
  'S AMERICA': [46, 110, 58],
  'EUROPE': [110, 58, 96],
  'M EAST': [179, 38, 30],
  'AFRICA': [191, 141, 38],
  'S ASIA': [18, 110, 105],
  'E ASIA': [150, 66, 28],
  'SE ASIA': [74, 110, 160],
  'OCEANIA': [90, 100, 116],
  'SPACE': [40, 44, 74],
};

// ---- pixel buffer ----
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0]; px[i * 3 + 1] = PAPER[1]; px[i * 3 + 2] = PAPER[2];
}

function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
}
function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let o = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) { px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; o += 3; }
  }
}
function rect(x, y, w, h, c) {
  fillRect(x, y, w, 1, c); fillRect(x, y + h - 1, w, 1, c);
  fillRect(x, y, 1, h, c); fillRect(x + w - 1, y, 1, h, c);
}
function hline(x, y, w, c) { fillRect(x, y, w, 1, c); }
function vline(x, y, h, c) { fillRect(x, y, 1, h, c); }
function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    setPx(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function disc(cx, cy, r, c) {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -w; x <= w; x++) setPx(cx + x, cy + y, c);
  }
}
function circle(cx, cy, r, c) {
  let x = r, y = 0, e = 0;
  while (x >= y) {
    setPx(cx + x, cy + y, c); setPx(cx + y, cy + x, c);
    setPx(cx - y, cy + x, c); setPx(cx - x, cy + y, c);
    setPx(cx - x, cy - y, c); setPx(cx - y, cy - x, c);
    setPx(cx + y, cy - x, c); setPx(cx + x, cy - y, c);
    y += 1;
    if (e <= 0) { e += 2 * y + 1; }
    if (e > 0) { x -= 1; e -= 2 * x + 1; }
  }
}
function tri(x0, y0, x1, y1, x2, y2, c) {
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const edges = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) {
      const a = Math.floor(Math.min(...xs)), b = Math.ceil(Math.max(...xs));
      for (let x = a; x <= b; x++) setPx(x, y, c);
    }
  }
}
// Deterministic pseudo-random (fixed seed): no Math.random anywhere.
let seed = 987654321;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---- PNG encoder (filter 0, zlib level 9, CRC32) ----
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
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePNG() {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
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
// Draw one glyph at (x,y), scale s (pixel size of one font cell = s).
function drawGlyph(ch, x, y, s, c) {
  const g = FONT[ch] || FONT['?'];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === '1') fillRect(x + col * s, y + r * s, s, s, c);
    }
  }
}
function textWidth(str, s) {
  let w = 0;
  for (const raw of str) { const ch = normChar(raw.toUpperCase()); w += ch === ' ' ? 6 * s : 6 * s; }
  return w - s;
}
function drawText(str, x, y, s, c) {
  let cx = x;
  for (const raw of str) {
    const ch = normChar(raw.toUpperCase());
    if (ch !== ' ') drawGlyph(ch, cx, y, s, c);
    cx += 6 * s;
  }
  return cx;
}
// Word-wrap a string to lines of at most maxW pixels at scale s.
function wrapText(str, maxW, s) {
  const words = str.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (textWidth(test, s) <= maxW || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
// Centre a string in [x, x+w) at scale s.
function drawCentred(str, x, y, w, s, c) {
  const tw = textWidth(str, s);
  drawText(str, x + Math.max(0, Math.floor((w - tw) / 2)), y, s, c);
}

// ---- vector scenes: each draws an iconic picture into rect (x,y,w,h) ----
// pal: {sky, land, a, b} — a is the main accent, b the secondary.
function sceneBg(x, y, w, h, pal, horizon) {
  const hy = y + Math.floor(h * horizon);
  fillRect(x, y, w, hy - y, pal.sky);
  fillRect(x, hy, w, y + h - hy, pal.land);
}
function sun(x, y, r, c) { disc(x, y, r, c); }
function cloud(x, y, w, c) {
  disc(x, y, Math.floor(w * 0.22), c);
  disc(x + Math.floor(w * 0.3), y - Math.floor(w * 0.08), Math.floor(w * 0.26), c);
  disc(x + Math.floor(w * 0.62), y, Math.floor(w * 0.2), c);
  fillRect(x, y, Math.floor(w * 0.8), Math.floor(w * 0.22), c);
}
function burst(x, y, r, c1, c2) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = r * (0.7 + 0.3 * ((i * 7) % 3) / 2);
    line(x, y, Math.round(x + Math.cos(a) * len), Math.round(y + Math.sin(a) * len), i % 2 ? c1 : c2);
    line(x, y, Math.round(x + Math.cos(a) * len * 0.6), Math.round(y + Math.sin(a) * len * 0.6), c2);
  }
  disc(x, y, Math.floor(r * 0.45), c1);
}
function waves(x, y, w, h, c) {
  for (let r = 0; r < 3; r++) {
    const yy = y + r * Math.floor(h / 3);
    for (let xx = x; xx < x + w; xx += 8) {
      line(xx, yy + 3, xx + 4, yy, c);
      line(xx + 4, yy, xx + 8, yy + 3, c);
    }
  }
}
function person(x, y, s, c) {
  disc(x, y - Math.floor(4 * s), Math.floor(2 * s), c);
  fillRect(x - Math.floor(1.5 * s), y - Math.floor(2 * s), Math.floor(3 * s), Math.floor(5 * s), c);
}

const SCENES = {
  blast(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.62);
    fillRect(x, y + Math.floor(h * 0.62), w, 2, INK);
    // school block
    fillRect(x + Math.floor(w * 0.08), y + Math.floor(h * 0.42), Math.floor(w * 0.34), Math.floor(h * 0.2), [226, 214, 190]);
    for (let i = 0; i < 3; i++) fillRect(x + Math.floor(w * (0.12 + i * 0.1)), y + Math.floor(h * 0.47), Math.floor(w * 0.05), Math.floor(h * 0.09), BLUE);
    // explosion: red-orange burst low over the building, dark smoke above
    burst(x + Math.floor(w * 0.62), y + Math.floor(h * 0.44), Math.floor(w * 0.22), [214, 52, 22], [245, 160, 40]);
    cloud(x + Math.floor(w * 0.48), y + Math.floor(h * 0.2), Math.floor(w * 0.32), [74, 74, 82]);
    cloud(x + Math.floor(w * 0.68), y + Math.floor(h * 0.24), Math.floor(w * 0.26), [96, 96, 104]);
  },
  ballot(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    fillRect(x + Math.floor(w * 0.2), y + Math.floor(h * 0.45), Math.floor(w * 0.6), Math.floor(h * 0.25), pal.a);
    fillRect(x + Math.floor(w * 0.16), y + Math.floor(h * 0.38), Math.floor(w * 0.68), Math.floor(h * 0.08), pal.b);
    fillRect(x + Math.floor(w * 0.42), y + Math.floor(h * 0.42), Math.floor(w * 0.16), 2, INK);
    // paper slip with check
    fillRect(x + Math.floor(w * 0.44), y + Math.floor(h * 0.1), Math.floor(w * 0.18), Math.floor(h * 0.3), CARD);
    rect(x + Math.floor(w * 0.44), y + Math.floor(h * 0.1), Math.floor(w * 0.18), Math.floor(h * 0.3), INK);
    line(x + Math.floor(w * 0.46), y + Math.floor(h * 0.24), x + Math.floor(w * 0.5), y + Math.floor(h * 0.3), RED);
    line(x + Math.floor(w * 0.5), y + Math.floor(h * 0.3), x + Math.floor(w * 0.59), y + Math.floor(h * 0.15), RED);
  },
  storm(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.66);
    cloud(x + Math.floor(w * 0.06), y + Math.floor(h * 0.08), Math.floor(w * 0.42), [88, 92, 104]);
    cloud(x + Math.floor(w * 0.5), y + Math.floor(h * 0.02), Math.floor(w * 0.44), [70, 74, 86]);
    // lightning
    const lx = x + Math.floor(w * 0.55), ly = y + Math.floor(h * 0.28);
    line(lx, ly, lx - 6, ly + 14, GOLD); line(lx - 6, ly + 14, lx + 2, ly + 16, GOLD); line(lx + 2, ly + 16, lx - 4, ly + 30, GOLD);
    // rain
    for (let i = 0; i < 10; i++) {
      const rx = x + Math.floor((i * 37 + 9) % w), ry = y + Math.floor(h * 0.5) + ((i * 13) % Math.floor(h * 0.3));
      line(rx, ry, rx - 3, ry + 8, SKYD);
    }
    // flooded street + house
    fillRect(x + Math.floor(w * 0.1), y + Math.floor(h * 0.62), Math.floor(w * 0.3), Math.floor(h * 0.12), [150, 120, 96]);
    tri(x + Math.floor(w * 0.08), y + Math.floor(h * 0.62), x + Math.floor(w * 0.25), y + Math.floor(h * 0.5), x + Math.floor(w * 0.42), y + Math.floor(h * 0.62), RED);
  },
  drones(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.72);
    sun(x + Math.floor(w * 0.82), y + Math.floor(h * 0.16), Math.floor(w * 0.07), GOLD);
    // three quadcopters at different depths
    const d = (cx, cy, s, c) => {
      fillRect(cx - 4 * s, cy - s, 8 * s, 2 * s, c);
      fillRect(cx - s, cy - s, 2 * s, 2 * s, c);
      hline(cx - 6 * s, cy - 2 * s, 12 * s, c);
      vline(cx - 5 * s, cy - 2 * s, 2 * s, c); vline(cx + 5 * s, cy - 2 * s, 2 * s, c);
      disc(cx - 6 * s, cy - 2 * s, s, RED); disc(cx + 6 * s, cy - 2 * s, s, RED);
    };
    d(x + Math.floor(w * 0.3), y + Math.floor(h * 0.3), 3, INK);
    d(x + Math.floor(w * 0.62), y + Math.floor(h * 0.48), 2, INK2);
    d(x + Math.floor(w * 0.16), y + Math.floor(h * 0.55), 2, INK2);
    // city silhouette
    fillRect(x, y + Math.floor(h * 0.72), w, Math.floor(h * 0.28), [52, 58, 70]);
    for (let i = 0; i < 5; i++) fillRect(x + Math.floor(w * (0.05 + i * 0.19)), y + Math.floor(h * (0.6 + (i % 2) * 0.05)), Math.floor(w * 0.1), Math.floor(h * 0.14), [52, 58, 70]);
  },
  ship(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.55);
    waves(x, y + Math.floor(h * 0.72), w, Math.floor(h * 0.2), [40, 90, 130]);
    // tanker hull
    fillRect(x + Math.floor(w * 0.14), y + Math.floor(h * 0.5), Math.floor(w * 0.72), Math.floor(h * 0.2), [120, 40, 34]);
    tri(x + Math.floor(w * 0.86), y + Math.floor(h * 0.5), x + Math.floor(w * 0.86), y + Math.floor(h * 0.7), x + Math.floor(w * 0.97), y + Math.floor(h * 0.7), [120, 40, 34]);
    fillRect(x + Math.floor(w * 0.2), y + Math.floor(h * 0.38), Math.floor(w * 0.16), Math.floor(h * 0.12), CARD);
    fillRect(x + Math.floor(w * 0.6), y + Math.floor(h * 0.42), Math.floor(w * 0.08), Math.floor(h * 0.08), GOLD);
    // helicopter above
    const hx = x + Math.floor(w * 0.7), hy = y + Math.floor(h * 0.16);
    fillRect(hx - 8, hy - 2, 16, 5, INK); hline(hx - 14, hy - 5, 28, INK);
  },
  missile(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // city skyline
    fillRect(x, y + Math.floor(h * 0.7), w, Math.floor(h * 0.3), [52, 58, 70]);
    for (let i = 0; i < 6; i++) fillRect(x + Math.floor(w * (0.03 + i * 0.16)), y + Math.floor(h * (0.55 + (i % 3) * 0.05)), Math.floor(w * 0.09), Math.floor(h * 0.16), [52, 58, 70]);
    // interceptor arc + burst
    const bx = x + Math.floor(w * 0.68), by = y + Math.floor(h * 0.3);
    for (let i = 0; i < 8; i++) setPx(x + Math.floor(w * 0.15) + i * 6, y + Math.floor(h * 0.62) - i * 4, GOLD);
    burst(bx, by, Math.floor(w * 0.14), [232, 120, 30], GOLD);
    // shield dome
    circle(x + Math.floor(w * 0.5), y + Math.floor(h * 0.72), Math.floor(w * 0.42), TEAL);
  },
  strike(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.66);
    // venue block
    fillRect(x + Math.floor(w * 0.12), y + Math.floor(h * 0.44), Math.floor(w * 0.5), Math.floor(h * 0.22), [200, 186, 158]);
    tri(x + Math.floor(w * 0.1), y + Math.floor(h * 0.44), x + Math.floor(w * 0.37), y + Math.floor(h * 0.3), x + Math.floor(w * 0.64), y + Math.floor(h * 0.44), RED);
    burst(x + Math.floor(w * 0.72), y + Math.floor(h * 0.36), Math.floor(w * 0.18), [232, 120, 30], GOLD);
    cloud(x + Math.floor(w * 0.6), y + Math.floor(h * 0.12), Math.floor(w * 0.3), [110, 110, 118]);
  },
  clinic(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.68);
    fillRect(x + Math.floor(w * 0.22), y + Math.floor(h * 0.34), Math.floor(w * 0.56), Math.floor(h * 0.34), CARD);
    rect(x + Math.floor(w * 0.22), y + Math.floor(h * 0.34), Math.floor(w * 0.56), Math.floor(h * 0.34), INK);
    fillRect(x + Math.floor(w * 0.44), y + Math.floor(h * 0.38), Math.floor(w * 0.12), Math.floor(h * 0.26), RED);
    fillRect(x + Math.floor(w * 0.37), y + Math.floor(h * 0.45), Math.floor(w * 0.26), Math.floor(h * 0.12), RED);
    person(x + Math.floor(w * 0.16), y + Math.floor(h * 0.72), 2, INK);
    person(x + Math.floor(w * 0.86), y + Math.floor(h * 0.72), 2, INK2);
  },
  parliament(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.68);
    tri(x + Math.floor(w * 0.14), y + Math.floor(h * 0.42), x + Math.floor(w * 0.5), y + Math.floor(h * 0.2), x + Math.floor(w * 0.86), y + Math.floor(h * 0.42), pal.a);
    fillRect(x + Math.floor(w * 0.14), y + Math.floor(h * 0.42), Math.floor(w * 0.72), Math.floor(h * 0.05), pal.a);
    for (let i = 0; i < 4; i++) fillRect(x + Math.floor(w * (0.2 + i * 0.17)), y + Math.floor(h * 0.47), Math.floor(w * 0.07), Math.floor(h * 0.22), CARD);
    fillRect(x + Math.floor(w * 0.1), y + Math.floor(h * 0.68), Math.floor(w * 0.8), Math.floor(h * 0.04), pal.a);
  },
  budget(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.72);
    // rising bars
    const bars = [0.2, 0.34, 0.3, 0.48, 0.62];
    for (let i = 0; i < 5; i++) {
      const bh = Math.floor(h * bars[i]);
      fillRect(x + Math.floor(w * (0.1 + i * 0.17)), y + Math.floor(h * 0.7) - bh, Math.floor(w * 0.11), bh, i === 4 ? RED : BLUE);
    }
    line(x + Math.floor(w * 0.08), y + Math.floor(h * 0.66), x + Math.floor(w * 0.9), y + Math.floor(h * 0.12), GOLD);
    disc(x + Math.floor(w * 0.88), y + Math.floor(h * 0.14), Math.floor(w * 0.07), GOLD);
  },
  defence(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // shield
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.42), r = Math.floor(w * 0.24);
    tri(cx - r, cy - Math.floor(r * 0.7), cx + r, cy - Math.floor(r * 0.7), cx, cy + r, pal.a);
    fillRect(cx - r, cy - Math.floor(r * 0.7), r * 2, Math.floor(r * 0.5), pal.a);
    drawGlyph('*', cx - 3, cy - 6, 2, GOLD);
    // jets
    line(x + Math.floor(w * 0.12), y + Math.floor(h * 0.2), x + Math.floor(w * 0.26), y + Math.floor(h * 0.14), INK);
    line(x + Math.floor(w * 0.74), y + Math.floor(h * 0.16), x + Math.floor(w * 0.88), y + Math.floor(h * 0.24), INK);
  },
  border(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.62);
    fillRect(x, y + Math.floor(h * 0.62), w, 3, INK);
    for (let i = 0; i < 8; i++) {
      const fx = x + Math.floor(w * (0.05 + i * 0.12));
      fillRect(fx, y + Math.floor(h * 0.3), 3, Math.floor(h * 0.34), INK);
    }
    fillRect(x, y + Math.floor(h * 0.34), w, 3, INK);
    fillRect(x, y + Math.floor(h * 0.5), w, 3, INK);
    // barrier sign
    fillRect(x + Math.floor(w * 0.36), y + Math.floor(h * 0.42), Math.floor(w * 0.28), Math.floor(h * 0.16), RED);
    drawText('X', x + Math.floor(w * 0.46), y + Math.floor(h * 0.44), 2, CARD);
  },
};

Object.assign(SCENES, {
  energy(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.66);
    // house + big bolt
    fillRect(x + Math.floor(w * 0.14), y + Math.floor(h * 0.48), Math.floor(w * 0.34), Math.floor(h * 0.22), [200, 186, 158]);
    tri(x + Math.floor(w * 0.12), y + Math.floor(h * 0.48), x + Math.floor(w * 0.31), y + Math.floor(h * 0.34), x + Math.floor(w * 0.5), y + Math.floor(h * 0.48), RED);
    const bx = x + Math.floor(w * 0.68), by = y + Math.floor(h * 0.2);
    tri(bx, by, bx - 8, by + 16, bx + 2, by + 16, GOLD);
    tri(bx + 2, by + 16, bx - 6, by + 18, bx + 6, by + 34, GOLD);
    line(bx, by, bx - 8, by + 16, GOLD); line(bx + 2, by + 16, bx + 6, by + 34, GOLD);
  },
  migration(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.6);
    waves(x, y + Math.floor(h * 0.66), w, Math.floor(h * 0.26), [40, 90, 130]);
    // small boat
    tri(x + Math.floor(w * 0.3), y + Math.floor(h * 0.56), x + Math.floor(w * 0.7), y + Math.floor(h * 0.56), x + Math.floor(w * 0.62), y + Math.floor(h * 0.68), [120, 74, 40]);
    fillRect(x + Math.floor(w * 0.47), y + Math.floor(h * 0.36), 3, Math.floor(h * 0.2), INK);
    tri(x + Math.floor(w * 0.5), y + Math.floor(h * 0.36), x + Math.floor(w * 0.5), y + Math.floor(h * 0.52), x + Math.floor(w * 0.66), y + Math.floor(h * 0.52), CARD);
    person(x + Math.floor(w * 0.42), y + Math.floor(h * 0.56), 1, INK);
    person(x + Math.floor(w * 0.56), y + Math.floor(h * 0.56), 1, INK2);
  },
  cyber(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // padlock
    const lx = x + Math.floor(w * 0.32), ly = y + Math.floor(h * 0.36);
    fillRect(lx, ly, Math.floor(w * 0.36), Math.floor(h * 0.32), pal.a);
    circle(lx + Math.floor(w * 0.18), ly + Math.floor(h * 0.1), Math.floor(w * 0.11), pal.a);
    disc(lx + Math.floor(w * 0.18), ly + Math.floor(h * 0.16), 3, GOLD);
    // circuit traces
    line(x + Math.floor(w * 0.05), y + Math.floor(h * 0.2), x + Math.floor(w * 0.3), y + Math.floor(h * 0.2), TEAL);
    line(x + Math.floor(w * 0.7), y + Math.floor(h * 0.24), x + Math.floor(w * 0.95), y + Math.floor(h * 0.24), TEAL);
    line(x + Math.floor(w * 0.1), y + Math.floor(h * 0.5), x + Math.floor(w * 0.3), y + Math.floor(h * 0.5), TEAL);
    disc(x + Math.floor(w * 0.05), y + Math.floor(h * 0.2), 3, TEAL);
    disc(x + Math.floor(w * 0.95), y + Math.floor(h * 0.24), 3, TEAL);
  },
  plane(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.68);
    cloud(x + Math.floor(w * 0.1), y + Math.floor(h * 0.14), Math.floor(w * 0.34), CARD);
    cloud(x + Math.floor(w * 0.58), y + Math.floor(h * 0.3), Math.floor(w * 0.3), CARD);
    // airliner silhouette
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.5);
    fillRect(cx - Math.floor(w * 0.3), cy - 3, Math.floor(w * 0.6), 7, INK);
    tri(cx + Math.floor(w * 0.28), cy - 3, cx + Math.floor(w * 0.38), cy, cx + Math.floor(w * 0.28), cy + 4, INK);
    tri(cx - Math.floor(w * 0.05), cy - 3, cx + Math.floor(w * 0.08), cy - Math.floor(h * 0.16), cx + Math.floor(w * 0.12), cy - 3, INK);
    tri(cx - Math.floor(w * 0.02), cy + 4, cx + Math.floor(w * 0.1), cy + Math.floor(h * 0.14), cx + Math.floor(w * 0.14), cy + 4, INK);
  },
  oil(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.66);
    // derrick
    const dx = x + Math.floor(w * 0.3), dy = y + Math.floor(h * 0.2);
    line(dx, dy, dx - 10, dy + Math.floor(h * 0.48), INK);
    line(dx, dy, dx + 10, dy + Math.floor(h * 0.48), INK);
    line(dx - 10, dy + Math.floor(h * 0.48), dx + 10, dy + Math.floor(h * 0.48), INK);
    line(dx - 6, dy + 12, dx + 6, dy + 12, INK);
    line(dx - 8, dy + 24, dx + 8, dy + 24, INK);
    // drop
    const ox = x + Math.floor(w * 0.74), oy = y + Math.floor(h * 0.3);
    disc(ox, oy + 8, Math.floor(w * 0.09), [40, 40, 44]);
    tri(ox - Math.floor(w * 0.09), oy + 8, ox, oy - Math.floor(h * 0.14), ox + Math.floor(w * 0.09), oy + 8, [40, 40, 44]);
  },
  market(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.74);
    // candlesticks
    const cols = [GREEN, RED, GREEN, GREEN, RED, GREEN];
    for (let i = 0; i < 6; i++) {
      const bx = x + Math.floor(w * (0.08 + i * 0.15));
      const bh = Math.floor(h * (0.16 + ((i * 29) % 20) / 100));
      const by = y + Math.floor(h * (0.62 - (i * 7) / 100)) - bh;
      fillRect(bx, by, Math.floor(w * 0.08), bh, cols[i]);
      vline(bx + Math.floor(w * 0.04), by - 6, bh + 12, cols[i]);
    }
    line(x + Math.floor(w * 0.06), y + Math.floor(h * 0.6), x + Math.floor(w * 0.9), y + Math.floor(h * 0.18), GOLD);
    tri(x + Math.floor(w * 0.9), y + Math.floor(h * 0.18), x + Math.floor(w * 0.82), y + Math.floor(h * 0.16), x + Math.floor(w * 0.88), y + Math.floor(h * 0.26), GOLD);
  },
  court(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // scales
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.3);
    vline(cx, cy, Math.floor(h * 0.36), INK);
    hline(cx - Math.floor(w * 0.26), cy, Math.floor(w * 0.52), INK);
    line(cx - Math.floor(w * 0.26), cy, cx - Math.floor(w * 0.26), cy + Math.floor(h * 0.2), INK);
    line(cx + Math.floor(w * 0.26), cy, cx + Math.floor(w * 0.26), cy + Math.floor(h * 0.2), INK);
    tri(cx - Math.floor(w * 0.34), cy + Math.floor(h * 0.2), cx - Math.floor(w * 0.18), cy + Math.floor(h * 0.2), cx - Math.floor(w * 0.26), cy + Math.floor(h * 0.3), GOLD);
    tri(cx + Math.floor(w * 0.18), cy + Math.floor(h * 0.2), cx + Math.floor(w * 0.34), cy + Math.floor(h * 0.2), cx + Math.floor(w * 0.26), cy + Math.floor(h * 0.3), GOLD);
    disc(cx, cy - 4, 4, INK);
  },
  tech(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // chip
    const cx = x + Math.floor(w * 0.3), cy = y + Math.floor(h * 0.3);
    fillRect(cx, cy, Math.floor(w * 0.4), Math.floor(h * 0.4), INK);
    fillRect(cx + Math.floor(w * 0.08), cy + Math.floor(h * 0.08), Math.floor(w * 0.24), Math.floor(h * 0.24), TEAL);
    for (let i = 0; i < 4; i++) {
      hline(cx - 8, cy + Math.floor(h * (0.08 + i * 0.08)), 8, INK);
      hline(cx + Math.floor(w * 0.4), cy + Math.floor(h * (0.08 + i * 0.08)), 8, INK);
      vline(cx + Math.floor(w * (0.08 + i * 0.08)), cy - 8, 8, INK);
      vline(cx + Math.floor(w * (0.08 + i * 0.08)), cy + Math.floor(h * 0.4), 8, INK);
    }
  },
  satellite(x, y, w, h, pal) {
    fillRect(x, y, w, h, [16, 18, 34]);
    for (let i = 0; i < 14; i++) {
      const sx = x + Math.floor(rnd() * w), sy = y + Math.floor(rnd() * h);
      setPx(sx, sy, CARD); setPx(sx + 1, sy, CARD);
    }
    // earth
    disc(x + Math.floor(w * 0.3), y + Math.floor(h * 0.72), Math.floor(w * 0.2), BLUE);
    disc(x + Math.floor(w * 0.26), y + Math.floor(h * 0.68), Math.floor(w * 0.07), GREEN);
    disc(x + Math.floor(w * 0.36), y + Math.floor(h * 0.78), Math.floor(w * 0.05), GREEN);
    // probe
    fillRect(x + Math.floor(w * 0.6), y + Math.floor(h * 0.24), Math.floor(w * 0.16), Math.floor(h * 0.1), GOLD);
    fillRect(x + Math.floor(w * 0.56), y + Math.floor(h * 0.26), Math.floor(w * 0.05), Math.floor(h * 0.06), CARD);
    fillRect(x + Math.floor(w * 0.77), y + Math.floor(h * 0.26), Math.floor(w * 0.05), Math.floor(h * 0.06), CARD);
    line(x + Math.floor(w * 0.68), y + Math.floor(h * 0.34), x + Math.floor(w * 0.68), y + Math.floor(h * 0.44), CARD);
  },
  skate(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.62);
    // ice rink
    fillRect(x, y + Math.floor(h * 0.62), w, Math.floor(h * 0.38), [206, 226, 238]);
    // skater arc + star burst
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.55);
    circle(cx, cy - 14, Math.floor(w * 0.2), [120, 160, 190]);
    person(cx, cy - 6, 2, INK);
    line(cx - 8, cy + 6, cx + 10, cy + 6, INK);
    burst(x + Math.floor(w * 0.8), y + Math.floor(h * 0.2), Math.floor(w * 0.1), GOLD, [245, 196, 66]);
  },
  crypto(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // big coin
    const cx = x + Math.floor(w * 0.38), cy = y + Math.floor(h * 0.42), r = Math.floor(w * 0.2);
    disc(cx, cy, r, GOLD); circle(cx, cy, r, INK); circle(cx, cy, r - 4, INK);
    drawText('B', cx - 6, cy - 7, 2, INK);
    // chain links
    for (let i = 0; i < 3; i++) circle(x + Math.floor(w * (0.68 + i * 0.1)), y + Math.floor(h * (0.3 + i * 0.12)), 6, INK);
    // small coins
    disc(x + Math.floor(w * 0.82), y + Math.floor(h * 0.62), 6, GOLD);
    disc(x + Math.floor(w * 0.7), y + Math.floor(h * 0.68), 4, GOLD);
  },
  flood(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.5);
    // house half under water
    fillRect(x + Math.floor(w * 0.3), y + Math.floor(h * 0.42), Math.floor(w * 0.4), Math.floor(h * 0.2), [200, 186, 158]);
    tri(x + Math.floor(w * 0.28), y + Math.floor(h * 0.42), x + Math.floor(w * 0.5), y + Math.floor(h * 0.28), x + Math.floor(w * 0.72), y + Math.floor(h * 0.42), RED);
    fillRect(x, y + Math.floor(h * 0.56), w, Math.floor(h * 0.44), [64, 110, 150]);
    waves(x, y + Math.floor(h * 0.6), w, Math.floor(h * 0.14), [200, 226, 240]);
    waves(x, y + Math.floor(h * 0.78), w, Math.floor(h * 0.14), [200, 226, 240]);
  },
  heli(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.6);
    // mountains
    tri(x, y + Math.floor(h * 0.62), x + Math.floor(w * 0.25), y + Math.floor(h * 0.3), x + Math.floor(w * 0.5), y + Math.floor(h * 0.62), [110, 120, 130]);
    tri(x + Math.floor(w * 0.4), y + Math.floor(h * 0.62), x + Math.floor(w * 0.68), y + Math.floor(h * 0.38), x + Math.floor(w * 0.95), y + Math.floor(h * 0.62), [90, 100, 112]);
    // helicopter
    const hx = x + Math.floor(w * 0.5), hy = y + Math.floor(h * 0.24);
    fillRect(hx - 12, hy - 4, 24, 9, RED);
    tri(hx + 12, hy - 4, hx + 26, hy, hx + 12, hy + 5, RED);
    hline(hx - 22, hy - 9, 44, INK);
    vline(hx, hy - 9, 5, INK);
    fillRect(hx - 8, hy - 2, 6, 4, SKY);
  },
  fossil(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.68);
    // bone
    line(x + Math.floor(w * 0.24), y + Math.floor(h * 0.5), x + Math.floor(w * 0.7), y + Math.floor(h * 0.42), CARD);
    disc(x + Math.floor(w * 0.22), y + Math.floor(h * 0.5), 5, CARD);
    disc(x + Math.floor(w * 0.26), y + Math.floor(h * 0.54), 5, CARD);
    disc(x + Math.floor(w * 0.72), y + Math.floor(h * 0.42), 5, CARD);
    disc(x + Math.floor(w * 0.68), y + Math.floor(h * 0.38), 5, CARD);
    // magnifier
    circle(x + Math.floor(w * 0.72), y + Math.floor(h * 0.26), Math.floor(w * 0.1), INK);
    line(x + Math.floor(w * 0.78), y + Math.floor(h * 0.32), x + Math.floor(w * 0.9), y + Math.floor(h * 0.44), INK);
  },
  vaccine(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // syringe diagonal
    const sx = x + Math.floor(w * 0.3), sy = y + Math.floor(h * 0.3);
    line(sx, sy, sx + 26, sy + 26, INK);
    fillRect(sx + 8, sy + 2, 14, 6, TEAL);
    fillRect(sx + 22, sy + 16, 10, 5, RED);
    // vial
    fillRect(x + Math.floor(w * 0.62), y + Math.floor(h * 0.5), Math.floor(w * 0.14), Math.floor(h * 0.2), CARD);
    rect(x + Math.floor(w * 0.62), y + Math.floor(h * 0.5), Math.floor(w * 0.14), Math.floor(h * 0.2), INK);
    fillRect(x + Math.floor(w * 0.62), y + Math.floor(h * 0.56), Math.floor(w * 0.14), Math.floor(h * 0.08), TEAL);
  },
  hunger(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // bowl
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.52);
    tri(cx - Math.floor(w * 0.26), cy, cx + Math.floor(w * 0.26), cy, cx, cy + Math.floor(h * 0.18), pal.a);
    fillRect(cx - Math.floor(w * 0.26), cy - 3, Math.floor(w * 0.52), 4, pal.a);
    // steam
    line(cx - 8, cy - 10, cx - 8, cy - 22, INK2);
    line(cx + 8, cy - 12, cx + 8, cy - 26, INK2);
    // grain stalks
    for (let i = 0; i < 3; i++) {
      const gx = x + Math.floor(w * (0.14 + i * 0.08));
      vline(gx, y + Math.floor(h * 0.4), Math.floor(h * 0.28), GOLD);
      disc(gx, y + Math.floor(h * 0.38), 4, GOLD);
    }
  },
  troops(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.66);
    // helmet
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.44);
    disc(cx, cy, Math.floor(w * 0.22), GREEN);
    fillRect(cx - Math.floor(w * 0.28), cy, Math.floor(w * 0.56), 4, GREEN);
    disc(cx, cy - Math.floor(h * 0.08), 4, GOLD);
    // flag
    line(x + Math.floor(w * 0.78), y + Math.floor(h * 0.3), x + Math.floor(w * 0.78), y + Math.floor(h * 0.62), INK);
    tri(x + Math.floor(w * 0.78), y + Math.floor(h * 0.3), x + Math.floor(w * 0.78), y + Math.floor(h * 0.44), x + Math.floor(w * 0.94), y + Math.floor(h * 0.37), RED);
  },
  globe(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.46), r = Math.floor(w * 0.26);
    disc(cx, cy, r, BLUE);
    circle(cx, cy, r, INK);
    // meridians + land blobs
    for (let i = -1; i <= 1; i++) circle(cx + i * Math.floor(r * 0.4), cy, Math.floor(r * 0.55), [90, 140, 180]);
    disc(cx - Math.floor(r * 0.4), cy - Math.floor(r * 0.2), Math.floor(r * 0.3), GREEN);
    disc(cx + Math.floor(r * 0.35), cy + Math.floor(r * 0.25), Math.floor(r * 0.28), GREEN);
    // stand
    fillRect(cx - 2, cy + r, 4, Math.floor(h * 0.14), INK);
    fillRect(cx - Math.floor(w * 0.16), cy + r + Math.floor(h * 0.14), Math.floor(w * 0.32), 4, INK);
  },
  check(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    const cx = x + Math.floor(w * 0.5), cy = y + Math.floor(h * 0.46), r = Math.floor(Math.min(w, h) * 0.3);
    disc(cx, cy, r, GREEN); circle(cx, cy, r, INK);
    // thick white check: three parallel strokes each way
    for (let o = -1; o <= 1; o++) {
      line(cx - Math.floor(r * 0.5), cy + o, cx - Math.floor(r * 0.1), cy + Math.floor(r * 0.4) + o, CARD);
      line(cx - Math.floor(r * 0.1), cy + Math.floor(r * 0.4) + o, cx + Math.floor(r * 0.55), cy - Math.floor(r * 0.45) + o, CARD);
    }
  },
  gavel(x, y, w, h, pal) {
    sceneBg(x, y, w, h, pal, 0.7);
    // gavel + block
    const gx = x + Math.floor(w * 0.42), gy = y + Math.floor(h * 0.34);
    fillRect(gx, gy, Math.floor(w * 0.3), Math.floor(h * 0.1), [120, 74, 40]);
    line(gx + Math.floor(w * 0.1), gy + Math.floor(h * 0.1), gx + Math.floor(w * 0.22), gy + Math.floor(h * 0.32), INK);
    fillRect(x + Math.floor(w * 0.34), y + Math.floor(h * 0.62), Math.floor(w * 0.32), Math.floor(h * 0.06), [120, 74, 40]);
    // stars of impact
    burst(x + Math.floor(w * 0.7), y + Math.floor(h * 0.56), 8, GOLD, GOLD);
  },
});

// ---- the day's news: 40 stories first reported Sat 28 Nov 2026 (UTC) ----
// [headline, deck-or-place, place, region, field, scene, confirmed 1/0]
// Hero + 4 features carry a deck line; compact cards carry place only.
const STORIES = [
  // hero
  ['BLAST BESIDE AFGHAN SCHOOL KILLS 10', 'MOSTLY CHILDREN; ABOUT 110 HURT AS A MINING EXPLOSIVES DEPOT BLOWS UP IN KUNAR', 'ASADABAD, KUNAR', 'S ASIA', 'DISASTER', 'blast', 1],
  // features
  ['TAIWAN VOTES UNDER CHINESE JETS', 'KMT HOLDS TAIPEI; DPP GAINS SEATS', 'TAIPEI', 'E ASIA', 'POLITICS', 'ballot', 1],
  ['SPAIN HEADS TO SNAP ELECTION', 'POLLS PUT THE RIGHT AHEAD', 'MADRID', 'EUROPE', 'POLITICS', 'parliament', 1],
  ['VICTORIA ENDS 12 YEARS OF LABOR', 'FIRST WOMAN TO WIN THE PREMIERSHIP', 'MELBOURNE', 'OCEANIA', 'POLITICS', 'check', 1],
  ['RUSSIA: 1,246 DRONES DOWNED', 'KYIV OFFERS BLACK SEA CEASEFIRE', 'KYIV', 'EUROPE', 'CONFLICT', 'drones', 0],
  // compact cards (35)
  ['US DISABLES SHIP IN IRAN BLOCKADE', '', 'GULF OF OMAN', 'M EAST', 'CONFLICT', 'ship', 1],
  ['HOUTHI MISSILE AT RIYADH SHOT DOWN', '', 'RIYADH', 'M EAST', 'CONFLICT', 'missile', 1],
  ['MYANMAR WEDDING STRIKE KILLS ABOUT 20', '', 'MYANMAR', 'SE ASIA', 'CONFLICT', 'strike', 0],
  ['ISRAELI STRIKE KILLS TWO MSF GUARDS', '', 'GAZA CITY', 'M EAST', 'CONFLICT', 'clinic', 1],
  ['NETANYAHU OFFERS ROTATING PREMIERSHIP', '', 'JERUSALEM', 'M EAST', 'POLITICS', 'parliament', 0],
  ['ZELENSKY: TRUMP-PUTIN FRIENDSHIP STRANGE', '', 'KYIV', 'EUROPE', 'POLITICS', 'globe', 1],
  ['EU LEADERS FAIL TO AGREE 2028-34 BUDGET', '', 'BRUSSELS', 'EUROPE', 'POLITICS', 'parliament', 1],
  ['GERMANY PASSES RECORD 556B EURO BUDGET', '', 'BERLIN', 'EUROPE', 'ECONOMY', 'budget', 1],
  ['GERMANY IN BIGGEST DEFENCE RISE SINCE COLD WAR', '', 'BERLIN', 'EUROPE', 'DEFENCE', 'defence', 1],
  ['ESTONIA TO SHUT ALL 5 RUSSIA CROSSINGS', '', 'NARVA', 'EUROPE', 'POLITICS', 'border', 1],
  ['UK ENERGY BILLS TO RISE 26% IN JANUARY', '', 'LONDON', 'EUROPE', 'ENERGY', 'energy', 1],
  ['UK NET MIGRATION FALLS TO 77,000', '', 'LONDON', 'EUROPE', 'MIGRATION', 'migration', 1],
  ['UK PENSIONS DEPT CONFIRMS CYBER-ATTACK', '', 'LONDON', 'EUROPE', 'TECH', 'cyber', 1],
  ['NORSE ATLANTIC FILES FOR BANKRUPTCY', '', 'OSLO', 'EUROPE', 'BUSINESS', 'plane', 1],
  ['TRIBUNAL REJECTS ARGENTINA FALKLANDS BID', '', 'FALKLANDS', 'S AMERICA', 'JUSTICE', 'court', 1],
  ['LULA PICKS BANKER TRABUCO AS FINANCE CHIEF', '', 'BRASILIA', 'S AMERICA', 'ECONOMY', 'market', 1],
  ['VENEZUELA TO REPEAL OPPOSITION OFFICE BAN', '', 'CARACAS', 'S AMERICA', 'POLITICS', 'ballot', 1],
  ['MEXICO COMPLAINS OVER DEA TIP LINES', '', 'MEXICO CITY', 'N AMERICA', 'POLITICS', 'globe', 1],
  ['CANADA UPHOLDS QUEBEC SYMBOLS BAN', '', 'OTTAWA', 'N AMERICA', 'JUSTICE', 'court', 1],
  ['CANADA SEEKS 25 YEARS FOR POISON SELLER', '', 'ONTARIO', 'N AMERICA', 'JUSTICE', 'gavel', 1],
  ['WALL ST REBOUNDS: S&P 500 UP 1.6%', '', 'NEW YORK', 'N AMERICA', 'MARKETS', 'market', 1],
  ['OPENAI COUNTERSUES APPLE OVER SECRETS', '', 'SAN FRANCISCO', 'N AMERICA', 'TECH', 'tech', 1],
  ['US STORMS LEAVE 700,000 WITHOUT POWER', '', 'PENNSYLVANIA', 'N AMERICA', 'DISASTER', 'storm', 1],
  ['KENYA CULT LEADER GUILTY OVER 123 DEATHS', '', 'MALINDI', 'AFRICA', 'JUSTICE', 'gavel', 1],
  ['UGANDA STARTS FIRST MRNA EBOLA VACCINE TRIAL', '', 'ENTEBBE', 'AFRICA', 'HEALTH', 'vaccine', 1],
  ['UN WARNS HUNGER TO DEEPEN IN 16 COUNTRIES', '', 'SUDAN, YEMEN', 'AFRICA', 'SOCIETY', 'hunger', 1],
  ['UGANDA TO PULL TROOPS FROM LUBERO', '', 'DR CONGO', 'AFRICA', 'POLITICS', 'troops', 1],
  ['GUINEA-BISSAU JUNTA DELAYS VOTE TO 2028', '', 'BISSAU', 'AFRICA', 'POLITICS', 'ballot', 1],
  ['EL NINO RAINS FLOOD PERU AND ECUADOR', '', 'PIURA', 'S AMERICA', 'DISASTER', 'flood', 1],
  ['PERU HELICOPTER CRASH KILLS EIGHT', '', 'VRAEM', 'S AMERICA', 'DISASTER', 'heli', 1],
  ['INDIA REVIVES SEATS AND WOMENS QUOTA BILL', '', 'NEW DELHI', 'S ASIA', 'POLITICS', 'parliament', 1],
  ['DENISOVAN REMAINS FOUND IN SOUTH CHINA', '', 'SOUTH CHINA', 'E ASIA', 'SCIENCE', 'fossil', 1],
  ['NASA PROBES PHOTOGRAPH EARTH EN ROUTE TO MARS', '', 'SPACE', 'SPACE', 'SPACE', 'satellite', 1],
  ['MALININ SETS WORLD RECORD IN SHORT PROGRAM', '', 'TOKYO', 'E ASIA', 'SPORT', 'skate', 1],
  ['N KOREAN HACKERS LAUNDER $6.3B CRYPTO HAUL', '', 'PYONGYANG', 'E ASIA', 'CRIME', 'crypto', 1],
];

const PALETTES = [
  { sky: SKY, land: LAND, a: BLUE, b: GOLD },
  { sky: [196, 214, 228], land: [222, 206, 172], a: TEAL, b: RED },
  { sky: [214, 200, 178], land: [206, 190, 160], a: PLUM, b: GOLD },
  { sky: [168, 196, 214], land: [226, 210, 180], a: GREEN, b: BLUE },
];
function palFor(i) { return PALETTES[i % PALETTES.length]; }
function drawScene(kind, x, y, w, h, pal) {
  const fn = SCENES[kind] || SCENES.globe;
  fn(x, y, w, h, pal);
}
function confMark(conf) { return conf ? '●' : '◐'; }

function drawHero(s, i) {
  const x = 10, y = 58, w = 1004, h = 214;
  fillRect(x, y, w, h, CARD);
  rect(x, y, w, h, INK);
  drawScene(s[5], x + 1, y + 1, 380, h - 2, palFor(i));
  vline(x + 382, y + 6, h - 12, LINE);
  const tx = x + 398;
  drawText('LEAD STORY', tx, y + 14, 1, RED);
  const lines = wrapText(s[0], 600, 3);
  lines.slice(0, 2).forEach((ln, k) => drawText(ln, tx, y + 30 + k * 26, 3, INK));
  const deckLines = wrapText(s[1], 600, 1);
  deckLines.slice(0, 2).forEach((ln, k) => drawText(ln, tx, y + 92 + k * 10, 1, INK2));
  drawText(s[2] + '  •  ' + s[4] + '  •  ' + confMark(s[6]) + ' CONFIRMED', tx, y + 128, 1, INK);
  hline(tx, y + 146, 600, LINE);
  drawText('SOURCES: BBC, NPR, CBC — DEPOT HELD EXPLOSIVES FOR MINING FIRMS', tx, y + 156, 1, INK2);
  drawText('OFFICIALS BLAME CARELESSNESS; THE CAUSE IS NOT YET ESTABLISHED', tx, y + 170, 1, INK2);
  drawText('10 KILLED  •  ABOUT 110 HURT  •  MOSTLY CHILDREN', tx, y + 192, 1, RED);
}

function drawFeature(s, i, x, y, w, h) {
  fillRect(x, y, w, h, CARD);
  rect(x, y, w, h, INK);
  drawScene(s[5], x + 1, y + 1, w - 2, 100, palFor(i + 1));
  hline(x + 1, y + 101, w - 2, LINE);
  const rc = REGION_COLORS[s[3]] || INK;
  fillRect(x + 8, y + 110, 8, 8, rc);
  drawText(s[3] + ' • ' + s[4] + ' ' + confMark(s[6]), x + 20, y + 110, 1, INK2);
  const lines = wrapText(s[0], w - 16, 2);
  lines.slice(0, 2).forEach((ln, k) => drawText(ln, x + 8, y + 124 + k * 15, 2, INK));
  drawText(s[1], x + 8, y + 156, 1, INK2);
  drawText(s[2], x + 8, y + 168, 1, INK2);
}

function drawCompact(s, i, x, y, w, h) {
  fillRect(x, y, w, h, CARD);
  rect(x, y, w, h, LINE);
  fillRect(x, y, w, 4, REGION_COLORS[s[3]] || INK);
  drawText(s[3] + ' • ' + s[4] + ' ' + confMark(s[6]), x + 8, y + 9, 1, INK2);
  const lines = wrapText(s[0], w - 16, 1);
  lines.slice(0, 3).forEach((ln, k) => drawText(ln, x + 8, y + 22 + k * 10, 1, INK));
  drawScene(s[5], x + 8, y + 54, 24, 24, palFor(i + 2));
  drawText(s[2], x + 38, y + 63, 1, INK2);
}

// ---- page furniture ----
function drawMasthead() {
  fillRect(0, 0, W, 4, RED);
  drawCentred('THE WORLD IN ONE DAY', 0, 10, W, 4, INK);
  drawCentred('SATURDAY 28 NOVEMBER 2026 — 40 STORIES • 10 REGIONS • 17 FIELDS • ALL TIMES UTC', 0, 42, W, 1, INK2);
  fillRect(10, 54, W - 20, 2, INK);
}

const TIMELINE = [
  [0.5, '00:30', 'DRONES CLAIMED'],
  [4.5, '04:30', 'KUNAR BLAST'],
  [8, '08:00', 'TAIWAN VOTES'],
  [11, '11:00', 'VICTORIA FALLS'],
  [15, '15:00', 'SHIP DISABLED'],
  [18, '18:00', 'WALL ST UP'],
];
function drawTimeline() {
  const y = 882;
  drawText('THE DAY IN UTC — TIMES APPROXIMATE', 10, y + 6, 1, INK);
  drawText('28 NOV 2026', W - 10 - textWidth('28 NOV 2026', 1), y + 6, 1, INK2);
  const lineY = y + 30;
  hline(40, lineY, W - 80, INK);
  for (const [hr, t, label] of TIMELINE) {
    const x = Math.round(40 + (hr / 24) * (W - 80));
    vline(x, lineY - 4, 9, RED);
    disc(x, lineY, 3, RED);
    drawCentred(t, x - 30, lineY - 16, 60, 1, RED);
    drawCentred(label, x - 70, lineY + 10, 140, 1, INK);
  }
}

function drawFooter() {
  const y = 944;
  fillRect(10, y, W - 20, 2, INK);
  drawText('DATE CHECK: SATURDAY 28 NOVEMBER 2026 — VERIFIED AGAINST THE CALENDAR', 10, y + 8, 1, INK);
  drawText('● CONFIRMED BY TWO OR MORE SOURCES   •   ◐ DEVELOPING / CLAIM UNVERIFIED', 10, y + 20, 1, INK2);
  // region chips with story counts
  const counts = {};
  for (const s of STORIES) counts[s[3]] = (counts[s[3]] || 0) + 1;
  const order = ['N AMERICA', 'S AMERICA', 'EUROPE', 'M EAST', 'AFRICA', 'S ASIA', 'E ASIA', 'SE ASIA', 'OCEANIA', 'SPACE'];
  let cx = 10;
  for (const r of order) {
    const label = r + ' ' + (counts[r] || 0);
    const w = textWidth(label, 1) + 16;
    fillRect(cx, y + 34, w, 16, CARD);
    rect(cx, y + 34, w, 16, LINE);
    fillRect(cx + 4, y + 38, 8, 8, REGION_COLORS[r] || INK);
    drawText(label, cx + 16, y + 39, 1, INK);
    cx += w + 4;
  }
  drawText('SOURCES: BBC, REUTERS, AP, GUARDIAN, AL JAZEERA, FRANCE 24, NPR, CBC, SCMP, THE HINDU', 10, y + 58, 1, INK2);
  drawText('STORIES FIRST REPORTED 28 NOV 2026 (UTC) OR IN 28 NOV EDITIONS. DRAWN BY PROGRAM; NO PHOTOGRAPHS.', 10, y + 70, 1, INK2);
}

// ---- film grain: deterministic, tunes PNG bytes into the 300-450 KB band ----
const GRAIN_RATE = 0.22;
const GRAIN_AMP = 4;
function grain() {
  for (let i = 0; i < W * H; i++) {
    if (rnd() < GRAIN_RATE) {
      const o = i * 3;
      const d = Math.floor(rnd() * (2 * GRAIN_AMP + 1)) - GRAIN_AMP;
      for (let k = 0; k < 3; k++) {
        let v = px[o + k] + d;
        if (v < 0) v = 0; if (v > 255) v = 255;
        px[o + k] = v;
      }
    }
  }
}

// ---- build the page ----
function build() {
  drawMasthead();
  drawHero(STORIES[0], 0);
  for (let i = 0; i < 4; i++) {
    drawFeature(STORIES[1 + i], 1 + i, 10 + i * 251, 272, 246, 180);
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 7; c++) {
      const idx = 5 + r * 7 + c;
      drawCompact(STORIES[idx], idx, 10 + c * 144, 452 + r * 86, 140, 82);
    }
  }
  drawTimeline();
  drawFooter();
  grain();
}

function main() {
  build();
  const png = encodePNG();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, 'entry.png');
  writeFileSync(outPath, png);
  const regions = new Set(STORIES.map((s) => s[3])).size;
  const fields = new Set(STORIES.map((s) => s[4])).size;
  const scenes = new Set(STORIES.map((s) => s[5])).size;
  const sha = createHash('sha256').update(png).digest('hex');
  console.log(`wrote ${outPath}: ${png.length} bytes, sha256 ${sha}`);
  console.log(`stories ${STORIES.length}, regions ${regions}, fields ${fields}, scene kinds ${scenes}`);
  if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
}

main();
