import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import sharp from 'sharp';
import { env } from '../config/env.js';

export const LOCAL_UPLOAD_DIR = path.resolve('uploads');
const FOLDERS = ['products', 'categories', 'branding', 'brands', 'promotions', 'banners', 'misc', 'combos'];
const OBJECT_NAME = new RegExp(`^(${FOLDERS.join('|')})/[A-Za-z0-9._/-]+$`);

let bucket = null;
if (env.gcs.bucket) {
  const options = { projectId: env.gcs.projectId || env.gcs.credentials?.project_id || undefined };
  if (env.gcs.credentials) options.credentials = env.gcs.credentials;
  bucket = new Storage(options).bucket(env.gcs.bucket);
}

export const storageDriver = bucket ? 'gcs' : 'local';

function objectName(folder, ext) {
  const date = new Date().toISOString().slice(0, 7);
  return `${folder}/${date}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
}

export function requestOrigin(req) {
  const xfHost = req?.get?.('x-forwarded-host') || req?.get?.('host');
  const xfProto = req?.get?.('x-forwarded-proto') || req?.protocol || 'https';
  if (xfHost && !/localhost|127\.0\.0\.1/i.test(xfHost)) {
    return `${xfProto}://${xfHost}`.replace(/\/$/, '');
  }
  const configured = (env.publicApiUrl || '').replace(/\/$/, '');
  if (configured && !/localhost|127\.0\.0\.1/i.test(configured)) return configured;
  if (xfHost) return `${xfProto}://${xfHost}`.replace(/\/$/, '');
  return configured || `http://localhost:${env.port}`;
}

/** Object path inside the bucket / local uploads folder, or null for external URLs. */
export function mediaObjectName(url) {
  if (!url || typeof url !== 'string') return null;
  const text = url.trim();
  try {
    const u = new URL(text, 'http://local.invalid');
    const pathname = decodeURIComponent(u.pathname);
    if (/storage\.googleapis\.com$/i.test(u.hostname) && env.gcs.bucket) {
      const prefix = `/${env.gcs.bucket}/`;
      if (pathname.startsWith(prefix)) return pathname.slice(prefix.length);
    }
    const uploads = pathname.match(/^\/uploads\/(.+)$/);
    if (uploads) return uploads[1];
  } catch {
    /* ignore */
  }
  const loose = text.match(/\/uploads\/(.+)$/);
  return loose ? loose[1] : null;
}

function mediaUrlFor(name, req) {
  return `${requestOrigin(req)}/uploads/${name}`;
}

/** Turn leftover localhost / private GCS URLs into an HTTPS URL the store and admin can load. */
export function publicMediaUrl(url, req) {
  const name = mediaObjectName(url);
  if (!name) return url;
  return mediaUrlFor(name, req);
}

function walkMedia(value, req) {
  if (value == null) return value;
  if (typeof value === 'string') return publicMediaUrl(value, req);
  if (Array.isArray(value)) return value.map((item) => walkMedia(item, req));
  if (typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
  if (typeof value.toJSON === 'function' && value.constructor?.name !== 'Object') {
    return walkMedia(value.toJSON(), req);
  }
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = walkMedia(item, req);
  }
  return out;
}

export function withPublicMedia(doc, req) {
  return walkMedia(doc, req);
}

export async function saveBuffer(buffer, { folder = 'misc', ext = 'webp', contentType = 'image/webp', req } = {}) {
  if (env.nodeEnv === 'production' && !bucket) {
    throw new Error('Image uploads need GCS_BUCKET on Cloud Run. Local disk URLs will not load on the hosted admin.');
  }
  const name = objectName(folder, ext);
  if (bucket) {
    const file = bucket.file(name);
    const payload = {
      resumable: false,
      contentType,
      metadata: { cacheControl: 'public, max-age=31536000, immutable' },
    };
    try {
      await file.save(buffer, { ...payload, public: true });
    } catch {
      await file.save(buffer, payload);
      try {
        await file.makePublic();
      } catch {
        // Uniform bucket-level access / public access prevention: served via /uploads.
      }
    }
    return mediaUrlFor(name, req);
  }
  const file = path.join(LOCAL_UPLOAD_DIR, name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, buffer);
  return mediaUrlFor(name, req);
}

export async function saveImage(input, { folder, maxSize = 1600, req } = {}) {
  const buffer = await sharp(input)
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  return saveBuffer(buffer, { folder, req });
}

export async function readMedia(name) {
  if (!name || name.includes('..') || !OBJECT_NAME.test(name)) return null;
  const localFile = path.join(LOCAL_UPLOAD_DIR, name);
  try {
    return { buffer: await fs.readFile(localFile), contentType: contentTypeFor(name) };
  } catch {
    /* not on disk */
  }
  if (!bucket) return null;
  try {
    const file = bucket.file(name);
    const [exists] = await file.exists();
    if (!exists) return null;
    const [[buffer], [meta]] = await Promise.all([file.download(), file.getMetadata()]);
    return { buffer, contentType: meta.contentType || contentTypeFor(name) };
  } catch {
    return null;
  }
}

function contentTypeFor(name) {
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.svg')) return 'image/svg+xml';
  return 'image/webp';
}

/** Stream a stored image from local disk or GCS. Mounted at /uploads. */
export async function serveMedia(req, res, next) {
  const name = decodeURIComponent(req.path.replace(/^\/+/, ''));
  if (!name || name.includes('..') || !OBJECT_NAME.test(name)) return next();
  try {
    const media = await readMedia(name);
    if (!media) return next();
    res.setHeader('Content-Type', media.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(media.buffer);
  } catch (err) {
    next(err);
  }
}
