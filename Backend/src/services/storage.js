import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import sharp from 'sharp';
import { env } from '../config/env.js';

export const LOCAL_UPLOAD_DIR = path.resolve('uploads');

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

function gcsPublicUrl(name) {
  const base = env.gcs.publicBaseUrl || `https://storage.googleapis.com/${env.gcs.bucket}`;
  return `${base}/${name}`;
}

/** Turn leftover localhost upload URLs into a public URL the hosted admin can load. */
export function publicMediaUrl(url) {
  if (!url || typeof url !== 'string') return url;
  const match = url.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/.*)$/i);
  if (!match) return url;
  const pathname = match[1];
  if (env.gcs.bucket && pathname.startsWith('/uploads/')) {
    return gcsPublicUrl(pathname.replace(/^\/uploads\//, ''));
  }
  if (env.publicApiUrl && !/localhost|127\.0\.0\.1/i.test(env.publicApiUrl)) {
    return `${env.publicApiUrl}${pathname}`;
  }
  return url;
}

export async function saveBuffer(buffer, { folder = 'misc', ext = 'webp', contentType = 'image/webp' } = {}) {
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
        // Uniform bucket-level access: grant allUsers:objectViewer on the bucket.
      }
    }
    return gcsPublicUrl(name);
  }
  const file = path.join(LOCAL_UPLOAD_DIR, name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, buffer);
  return `${env.publicApiUrl}/uploads/${name}`;
}

export async function saveImage(input, { folder, maxSize = 1600 } = {}) {
  const buffer = await sharp(input)
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  return saveBuffer(buffer, { folder });
}
