import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const PAPER = [0xf5, 0xf6, 0xf3];
const INK = [0x12, 0x14, 0x17];
const BRAND = [0x4f, 0x46, 0xe5];
const WHITE = [0xff, 0xff, 0xff];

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

function inRoundRect(x, y, rx, ry, w, h, r) {
  const cx = rx + w / 2;
  const cy = ry + h / 2;
  const dx = Math.max(Math.abs(x - cx) - (w / 2 - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (h / 2 - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function inCapsule(x, y, x1, y1, x2, y2, r) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy;
  const t = Math.max(0, Math.min(1, ((x - x1) * vx + (y - y1) * vy) / len2));
  const px = x1 + t * vx;
  const py = y1 + t * vy;
  const dx = x - px;
  const dy = y - py;
  return dx * dx + dy * dy <= r * r;
}

const ANGLE = (10 * Math.PI) / 180;
const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);

/** Sample BrandMark in its 28x28 coordinate space. Returns [r, g, b, a]. */
function sampleMark(u, v) {
  // Front card: rect x=7 y=5 w=19 h=22 rx=5
  if (inRoundRect(u, v, 7, 5, 19, 22, 5)) {
    // Two rounded lines: M12 13h9 and M12 18h6 with strokeWidth=2.1 (radius 1.05)
    if (inCapsule(u, v, 12, 13, 21, 13, 1.05) || inCapsule(u, v, 12, 18, 18, 18, 1.05)) {
      return [WHITE[0], WHITE[1], WHITE[2], 1];
    }
    return [INK[0], INK[1], INK[2], 1];
  }
  // Back card: rect x=1 y=3 w=18 h=21 rx=5 rotated -10deg around (10, 14)
  const dx = u - 10;
  const dy = v - 14;
  const ru = 10 + dx * COS - dy * SIN;
  const rv = 14 + dx * SIN + dy * COS;
  if (inRoundRect(ru, rv, 1, 3, 18, 21, 5)) {
    return [BRAND[0], BRAND[1], BRAND[2], 1];
  }
  return [0, 0, 0, 0];
}

/** 4x4 supersampled anti-aliased rasterizer of BrandMark -> PNG buffer. */
function renderPng(size, { background = null, padRatio = 0 } = {}) {
  const SS = 4;
  const pad = size * padRatio;
  const art = size - pad * 2;
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          const u = ((px - pad) / art) * 28;
          const v = ((py - pad) / art) * 28;

          let [sr, sg, sb, sa] = u >= -2 && u <= 30 && v >= -2 && v <= 30 ? sampleMark(u, v) : [0, 0, 0, 0];
          if (background) {
            sr = sr * sa + background[0] * (1 - sa);
            sg = sg * sa + background[1] * (1 - sa);
            sb = sb * sa + background[2] * (1 - sa);
            sa = 1;
          }
          rAcc += sr * sa;
          gAcc += sg * sa;
          bAcc += sb * sa;
          aAcc += sa;
        }
      }

      const n = SS * SS;
      const alpha = aAcc / n;
      const p = rowStart + 1 + x * 4;
      if (alpha > 0) {
        raw[p] = Math.round(rAcc / aAcc);
        raw[p + 1] = Math.round(gAcc / aAcc);
        raw[p + 2] = Math.round(bAcc / aAcc);
        raw[p + 3] = Math.round(alpha * 255);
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

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="28" height="28" fill="none">
<style>
:root{--brand:#4f46e5;--card:#121417;--line:#ffffff}
@media (prefers-color-scheme: dark){:root{--brand:#a5b4fc;--card:#eef1f3;--line:#0a0b0d}}
</style>
<rect x="1" y="3" width="18" height="21" rx="5" fill="var(--brand)" transform="rotate(-10 10 14)"/>
<rect x="7" y="5" width="19" height="22" rx="5" fill="var(--card)"/>
<path d="M12 13h9m-9 5h6" stroke="var(--line)" stroke-width="2.1" stroke-linecap="round"/>
</svg>
`;

writeFileSync(path.join(out, "favicon.svg"), svg);
writeFileSync(
  path.join(out, "favicon.ico"),
  buildIco([16, 32, 48].map((size) => ({ size, data: renderPng(size, { padRatio: 0.04 }) }))),
);
writeFileSync(path.join(out, "apple-touch-icon.png"), renderPng(180, { background: PAPER, padRatio: 0.18 }));
writeFileSync(path.join(out, "icon-192.png"), renderPng(192, { background: PAPER, padRatio: 0.16 }));
writeFileSync(path.join(out, "icon-512.png"), renderPng(512, { background: PAPER, padRatio: 0.16 }));

console.log("Favicons generated in public/: favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png");
