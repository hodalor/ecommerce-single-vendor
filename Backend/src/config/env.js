import 'dotenv/config';

const required = ['MONGODB_URI', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required env variable: ${key}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const port = Number(process.env.PORT) || 5000;

function parseJsonEnv(raw) {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text) return null;
  try {
    if (text.startsWith('{')) return JSON.parse(text);
    return JSON.parse(Buffer.from(text, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

function gcsCredentials() {
  return (
    parseJsonEnv(process.env.GCS_CREDENTIALS_JSON) ||
    parseJsonEnv(process.env.GCS_CREDENTIALS_BASE64) ||
    parseJsonEnv(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim().startsWith('{') ? process.env.GOOGLE_APPLICATION_CREDENTIALS : '')
  );
}

export const env = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
  publicApiUrl: (process.env.PUBLIC_API_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  webUrl: (process.env.WEB_URL || (process.env.NODE_ENV === 'production' ? 'https://ebkenterprise.com' : 'http://localhost:5175')).replace(/\/$/, ''),
  gcs: {
    bucket: process.env.GCS_BUCKET || '',
    projectId: process.env.GCS_PROJECT_ID || '',
    credentialsBase64: process.env.GCS_CREDENTIALS_BASE64 || '',
    credentials: gcsCredentials(),
    publicBaseUrl: (process.env.GCS_PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  },
  paystack: {
    secretKey: process.env.PAYSTACK_SECRET_KEY || '',
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
    baseUrl: (process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, ''),
  },
  momo: (() => {
    const targetEnvironment = (process.env.MOMO_TARGET_ENVIRONMENT || 'sandbox').trim() || 'sandbox';
    const sandbox = targetEnvironment === 'sandbox';
    return {
      collectionKey: process.env.MOMO_COLLECTION_KEY || '',
      apiUser: process.env.MOMO_API_USER || '',
      apiKey: process.env.MOMO_API_KEY || '',
      targetEnvironment,
      baseUrl: (
        process.env.MOMO_BASE_URL ||
        (sandbox ? 'https://sandbox.momodeveloper.mtn.com' : 'https://proxy.momoapi.mtn.com')
      ).replace(/\/$/, ''),
      // Sandbox only accepts EUR. Ghana production Collections uses GHS.
      currency: (process.env.MOMO_CURRENCY || (sandbox ? 'EUR' : 'GHS')).trim().toUpperCase(),
      callbackUrl: (process.env.MOMO_CALLBACK_URL || '').replace(/\/$/, ''),
      callbackHost: (process.env.MOMO_CALLBACK_HOST || '').trim(),
    };
  })(),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || 'EBK <noreply@ebk.com>',
  },
  sms: {
    apiKey: process.env.TELECONIC_API_KEY || '',
    senderId: (process.env.TELECONIC_SENDER_ID || '').trim().slice(0, 11),
    baseUrl: (process.env.TELECONIC_BASE_URL || 'https://sms.teleconic.com/api/v1').replace(/\/$/, ''),
  },
};
