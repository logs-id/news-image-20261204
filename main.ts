// news-image-20261204 hand-in (Node 22, standard library only).
// The entry is the front page in entry.png, rendered once from page.html.
// This program copies it to /output/entry.png and, as a courtesy, prints
// any gate limit it is past on stderr (the gate itself still decides).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const here = new URL('.', import.meta.url).pathname;
const src = join(here, 'entry.png');
const dst = join(outDir, 'entry.png');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
copyFileSync(src, dst);

const problems = gateProblems(readFileSync(src));
if (problems.length > 0) {
  console.error(`main.ts: copied entry.png (${statSync(src).size} bytes), but the gate refuses it:`);
  for (const p of problems) console.error(`  ${p}`);
} else {
  console.error(`news-image-20261204: copied entry.png (${statSync(src).size} bytes) to ${dst}`);
}

// The gate's limits for this competition: at most 1 MiB, at most 1024x1024,
// a whole PNG or JPEG. Dimensions are read from the PNG IHDR or the JPEG
// frame header in the file's first bytes.
function gateProblems(buf: Buffer): string[] {
  const found: string[] = [];
  if (buf.length > 1048576) found.push(`picture cap: entry.png is ${buf.length.toLocaleString('en-US')} bytes (max 1,048,576)`);
  const size = imageSize(buf);
  if (size === null) found.push('picture: entry.png is neither a PNG nor a JPEG whose size can be read');
  else if (size.w > 1024 || size.h > 1024) found.push(`picture cap: entry.png is ${size.w}x${size.h} pixels (max 1024x1024)`);
  return found;
}

function imageSize(b: Buffer): { w: number; h: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngSig.every((v, i) => b[i] === v) && b.subarray(12, 16).toString('latin1') === 'IHDR') {
    return { w: u32(16), h: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16(at + 7), h: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
