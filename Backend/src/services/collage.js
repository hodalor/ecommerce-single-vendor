import sharp from 'sharp';
import { saveBuffer } from './storage.js';
import { LOCAL_UPLOAD_DIR } from './storage.js';
import { env } from '../config/env.js';
import fs from 'node:fs/promises';
import path from 'node:path';

const SIZE = 1000;
const GAP = 12;
const BG = { r: 255, g: 255, b: 255, alpha: 1 };

async function loadImage(url) {
  try {
    if (url.startsWith(`${env.publicApiUrl}/uploads/`)) {
      return await fs.readFile(path.join(LOCAL_UPLOAD_DIR, url.slice(`${env.publicApiUrl}/uploads/`.length)));
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

function layout(count) {
  const half = (SIZE - GAP) / 2;
  const full = SIZE;
  if (count === 1) return [{ left: 0, top: 0, width: full, height: full }];
  if (count === 2) {
    return [
      { left: 0, top: 0, width: half, height: full },
      { left: half + GAP, top: 0, width: half, height: full },
    ];
  }
  if (count === 3) {
    return [
      { left: 0, top: 0, width: half, height: full },
      { left: half + GAP, top: 0, width: half, height: half },
      { left: half + GAP, top: half + GAP, width: half, height: half },
    ];
  }
  return [
    { left: 0, top: 0, width: half, height: half },
    { left: half + GAP, top: 0, width: half, height: half },
    { left: 0, top: half + GAP, width: half, height: half },
    { left: half + GAP, top: half + GAP, width: half, height: half },
  ];
}

async function tile(buffer, width, height) {
  const w = Math.round(width);
  const h = Math.round(height);
  if (!buffer) {
    return sharp({ create: { width: w, height: h, channels: 4, background: { r: 241, g: 244, b: 249, alpha: 1 } } })
      .png()
      .toBuffer();
  }
  return sharp(buffer).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).toBuffer();
}

/** Builds a square collage from up to four product image URLs and stores it. */
export async function generateCollage(imageUrls) {
  const urls = imageUrls.filter(Boolean).slice(0, 4);
  if (urls.length === 0) return '';
  const buffers = await Promise.all(urls.map(loadImage));
  const slots = layout(urls.length);
  const composites = await Promise.all(
    slots.map(async (s, i) => ({ input: await tile(buffers[i], s.width, s.height), left: Math.round(s.left), top: Math.round(s.top) }))
  );
  const out = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: BG } })
    .composite(composites)
    .webp({ quality: 85 })
    .toBuffer();
  return saveBuffer(out, { folder: 'combos' });
}
