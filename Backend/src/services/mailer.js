import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

function transport() {
  if (!env.smtp.host) return null;
  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
}

export async function sendMail({ to, subject, text, html }) {
  const tx = transport();
  if (!tx) {
    console.log(`[mail] No SMTP configured. Would send to ${to}: ${subject}\n${text}`);
    return { sent: false };
  }
  await tx.sendMail({ from: env.smtp.from, to, subject, text, html });
  return { sent: true };
}
