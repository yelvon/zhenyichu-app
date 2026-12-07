// Generates placeholder PNG assets (solid berry-pink) for local runs.
// The real icon PNGs are binary files that cannot travel through the
// current GitHub push channel, so a fresh clone has no assets/ images
// and `expo start` may complain about missing icon files.
// Run once after cloning:  node scripts/gen-placeholder-assets.mjs
// Existing files are never overwritten.
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function solidPng(size, [r, g, b]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const row = Buffer.alloc(1 + size * 4);
  for (let x = 0; x < size; x++) {
    row[1 + x * 4] = r;
    row[1 + x * 4 + 1] = g;
    row[1 + x * 4 + 2] = b;
    row[1 + x * 4 + 3] = 255;
  }
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BERRY = [0xe7, 0x54, 0x80];
const LIGHT = [0xff, 0xe4, 0xec];
const files = [
  ['assets/icon.png', 1024, BERRY],
  ['assets/android-icon-foreground.png', 1024, BERRY],
  ['assets/android-icon-background.png', 1024, LIGHT],
  ['assets/android-icon-monochrome.png', 1024, BERRY],
  ['assets/splash-icon.png', 512, BERRY],
  ['assets/favicon.png', 48, BERRY],
];
let made = 0;
for (const [rel, size, color] of files) {
  const abs = join(root, rel);
  if (existsSync(abs)) continue;
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, solidPng(size, color));
  made++;
  console.log('created', rel);
}
console.log(made === 0 ? 'all assets already exist, nothing to do' : `done, ${made} placeholder(s) created`);
