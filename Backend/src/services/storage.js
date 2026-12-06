import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import sharp from 'sharp';
import { env } from '../config/env.js';

export const LOCAL_UPLOAD_DIR = path.resolve('uploads');

let bucket = null;
if (env.gcs.bucket) {
  const options = { projectId: env.gcs.projectId || undefined };
  if (env.gcs.credentialsBase64) {
    options.credentials = JSON.parse(Buffer.from(env.gcs.credentialsBase64, 'base64').toString('utf8'));
  }
  // Without inline credentials the client falls back to GOOGLE_APPLICATION_CREDENTIALS.
  bucket = new Storage(options).bucket(env.gcs.bucket);
}

export const storageDriver = bucket ? 'gcs' : 'local';

function objectName(folder, ext) {
  const date = new Date().toISOString().slice(0, 7);
  return `${folder}/${date}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
}

export async function saveBuffer(buffer, { folder = 'misc', ext = 'webp', contentType = 'image/webp' } = {}) {
  const name = objectName(folder, ext);
  if (bucket) {
    await bucket.file(name).save(buffer, {
      resumable: false,
      contentType,
      metadata: { cacheControl: 'public, max-age=31536000, immutable' },
    });
    const base = env.gcs.publicBaseUrl || `https://storage.googleapis.com/${env.gcs.bucket}`;
    return `${base}/${name}`;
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
