/**
 * Creates a sandbox API user and API key from the Collections subscription key.
 * Prints the values to paste into Backend/.env. Does not write secrets to disk.
 *
 * Usage: npm run momo:sandbox
 */
import 'dotenv/config';
import crypto from 'node:crypto';

const key = process.env.MOMO_COLLECTION_KEY || '';
const base = (process.env.MOMO_BASE_URL || 'https://sandbox.momodeveloper.mtn.com').replace(/\/$/, '');
const target = process.env.MOMO_TARGET_ENVIRONMENT || 'sandbox';

function callbackHost() {
  if (process.env.MOMO_CALLBACK_HOST) return process.env.MOMO_CALLBACK_HOST.replace(/^https?:\/\//, '').split('/')[0];
  const raw = process.env.MOMO_CALLBACK_URL || process.env.PUBLIC_API_URL || '';
  try {
    const host = new URL(raw).hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') return host;
  } catch {
    /* local sandbox testing polls status instead of receiving callbacks */
  }
  return 'webhook.site';
}

if (!key) {
  console.error('Set MOMO_COLLECTION_KEY in Backend/.env to the Collections primary subscription key, then run this again.');
  process.exit(1);
}
if (target !== 'sandbox') {
  console.error('This script only provisions sandbox users. Production API users come from the MTN partner portal.');
  process.exit(1);
}

const apiUser = crypto.randomUUID();
const host = callbackHost();

const created = await fetch(`${base}/v1_0/apiuser`, {
  method: 'POST',
  headers: {
    'X-Reference-Id': apiUser,
    'Ocp-Apim-Subscription-Key': key,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ providerCallbackHost: host }),
});

if (created.status !== 201) {
  const text = await created.text();
  console.error(`Could not create the sandbox API user (${created.status}). ${text}`);
  process.exit(1);
}

const keyed = await fetch(`${base}/v1_0/apiuser/${apiUser}/apikey`, {
  method: 'POST',
  headers: { 'Ocp-Apim-Subscription-Key': key },
});
const body = await keyed.json().catch(() => ({}));
if (!keyed.ok || !body.apiKey) {
  console.error(`API user was created, but the API key request failed (${keyed.status}).`);
  process.exit(1);
}

console.log('Sandbox API user created. Paste these into Backend/.env, then restart the API:\n');
console.log(`MOMO_API_USER=${apiUser}`);
console.log(`MOMO_API_KEY=${body.apiKey}`);
console.log(`\nCallback host registered: ${host}`);
console.log('Sandbox currency must stay EUR. Local checkout confirms payment by polling, because MTN cannot call localhost.');
