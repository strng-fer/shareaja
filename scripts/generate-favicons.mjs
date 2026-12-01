import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const INK = [0x12, 0x12, 0x11];
const PAPER = [0xf0, 0xed, 0xe6];
const ACCENT = [0xd9, 0x77, 0x57];

// 16x16 grid: '.' transparent, 'k' ink body, 'w' paper outline, 'a' accent clip
const GRID = [
  "................",
  "......aaaa......",
  "......aaaa......",
  "...wwwwwwwwww...",
  "...wkkkkkkkkw...",
  "...wkkkkkkkkw...",
  "...wkkkkkkkkw...",
  "...wkkkkkkkkw...",
  "...wkwwwwwwkw...",
  "...wkkkkkkkkw...",
  "...wkwwwwwwkw...",
  "...wkkkkkkkkw...",
  "...wkwwwwkkkw...",
  "...wkkkkkkkkw...",
  "...wwwwwwwwww...",
  "................",
];

const COLOR = { k: INK, w: PAPER, a: ACCENT };

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Nearest-neighbour upscale of the 16x16 grid, then PNG encode. */
function renderPng(size, { background = null, pad = 0 } = {}) {
  const scale = Math.max(1, Math.floor((size - pad * 2) / 16));
  const art = scale * 16;
  const offset = Math.floor((size - art) / 2);
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = x - offset;
      const py = y - offset;
      let rgb = background;
      if (px >= 0 && py >= 0 && px < art && py < art) {
        const cell = GRID[Math.floor(py / scale)][Math.floor(px / scale)];
        if (COLOR[cell]) rgb = COLOR[cell];
      }
      const p = rowStart + 1 + x * 4;
      if (rgb) {
        raw[p] = rgb[0];
        raw[p + 1] = rgb[1];
        raw[p + 2] = rgb[2];
        raw[p + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** PNG-in-ICO container (supported by every current browser). */
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);

  let offset = 6 + pngs.length * 16;
  const entries = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[4] = 1;
    e[6] = 32;
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });

  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const out = path.join(process.cwd(), "public");
mkdirSync(out, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges">
<style>
:root{--ink:#121211;--paper:#f0ede6;--accent:#d97757}
@media (prefers-color-scheme: light){:root{--ink:#181715;--paper:#efece4}}
</style>
<g fill="none">
<rect x="3.5" y="3.5" width="9" height="11" fill="var(--ink)" stroke="var(--paper)" stroke-width="1"/>
<rect x="6" y="1" width="4" height="3" fill="var(--accent)"/>
<rect x="5" y="8" width="6" height="1" fill="var(--paper)"/>
<rect x="5" y="10" width="6" height="1" fill="var(--paper)"/>
<rect x="5" y="12" width="3" height="1" fill="var(--paper)"/>
</g>
</svg>
`;

writeFileSync(path.join(out, "favicon.svg"), svg);
writeFileSync(path.join(out, "favicon.ico"), buildIco([16, 32, 48].map((size) => ({ size, data: renderPng(size) }))));
writeFileSync(path.join(out, "apple-touch-icon.png"), renderPng(180, { background: INK, pad: 20 }));
writeFileSync(path.join(out, "icon-192.png"), renderPng(192, { background: INK }));
writeFileSync(path.join(out, "icon-512.png"), renderPng(512, { background: INK }));

console.log("Favicons generated in public/: favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png");
