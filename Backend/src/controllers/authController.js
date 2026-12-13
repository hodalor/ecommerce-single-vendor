import crypto from 'crypto';
import User from '../models/User.js';
import PasswordReset from '../models/PasswordReset.js';
import Product from '../models/Product.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { lookupTown } from '../data/ghanaLocations.js';
import { isStaff, presentUser } from '../config/access.js';
import PhoneCode from '../models/PhoneCode.js';
import { sendMail } from '../services/mailer.js';
import { normalizePhone, phoneLookup, sendSms } from '../services/sms.js';
import { env } from '../config/env.js';

function hashCode(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

async function findByPhone(raw) {
  const values = phoneLookup(raw);
  if (!values.length) return null;
  return User.findOne({ phone: { $in: values } });
}

function freshCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

async function sendVerifyCode(phone) {
  const code = freshCode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await PhoneCode.deleteMany({ phone, purpose: 'verify' });
  await PhoneCode.create({ phone, purpose: 'verify', codeHash: hashCode(code), expiresAt });
  try {
    await sendSms({
      to: phone,
      message: `Your EBK verification code is ${code}. It expires in 15 minutes.`,
      reference: `verify-${phone}-${expiresAt.getTime()}`,
    });
  } catch (err) {
    await PhoneCode.deleteMany({ phone, purpose: 'verify' });
    throw new ApiError(502, 'We could not send the text message. Try again in a moment.');
  }
}

async function sendEmailCode(email) {
  const code = freshCode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await PhoneCode.deleteMany({ email, purpose: 'verify' });
  await PhoneCode.create({ email, purpose: 'verify', codeHash: hashCode(code), expiresAt });
  await sendMail({
    to: email,
    subject: 'Your EBK verification code',
    text: `Your EBK verification code is ${code}. It expires in 15 minutes.`,
    html: `<p>Your EBK verification code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 15 minutes.</p>`,
  });
}

function checkCode(row, code) {
  if (!row || row.codeHash !== hashCode(code)) {
    if (row) {
      row.attempts += 1;
      if (row.attempts >= 5) return row.deleteOne().then(() => false);
      return row.save().then(() => false);
    }
    return false;
  }
  return true;
}

export async function register(req, res) {
  const { name, password, city, region, street, landmark } = req.body;
  const channel = req.body.channel === 'email' ? 'email' : 'phone';
  if (!name || !password) throw ApiError.badRequest('Name and password are required');
  if (password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');

  const picked = String(city || '').trim();
  const pickedRegion = String(region || '').trim() || lookupTown(picked) || '';
  if (!picked || !pickedRegion) throw ApiError.badRequest('Choose your region and town. If your town is not listed, choose Other and type it.');

  const address = {
    fullName: name,
    region: pickedRegion,
    city: picked,
    street: String(street || '').trim(),
    landmark: String(landmark || '').trim(),
    isDefault: true,
  };
  const base = { name, password, region: pickedRegion, city: picked, role: 'customer', addresses: [address] };

  if (channel === 'email') {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email.includes('@')) throw ApiError.badRequest('Enter a valid email');
    const exists = await User.findOne({ email });
    if (exists) throw new ApiError(409, 'An account with this email already exists');
    const user = await User.create({ ...base, email, emailVerified: false });
    try {
      await sendEmailCode(email);
    } catch (err) {
      await User.deleteOne({ _id: user._id });
      throw err;
    }
    return res.status(201).json({
      needsVerification: true,
      channel: 'email',
      email,
      message: 'We sent a 6-digit code to your email.',
    });
  }

  const canonical = normalizePhone(req.body.phone);
  if (!canonical) throw ApiError.badRequest('Enter a valid phone number');
  const phoneTaken = await findByPhone(canonical);
  if (phoneTaken) throw new ApiError(409, 'An account with this phone number already exists');
  address.phone = canonical;
  const user = await User.create({ ...base, phone: canonical, phoneVerified: false, addresses: [address] });
  try {
    await sendVerifyCode(canonical);
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }
  res.status(201).json({
    needsVerification: true,
    channel: 'phone',
    phone: canonical,
    message: 'We sent a 6-digit code to your phone.',
  });
}

export async function verifyContact(req, res) {
  const channel = req.body.channel === 'email' || req.body.email ? 'email' : 'phone';
  const code = String(req.body.code || '').trim();
  if (code.length !== 6) throw ApiError.badRequest('Enter the 6-digit code');

  if (channel === 'email') {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) throw ApiError.badRequest('Enter the email and the 6-digit code');
    const row = await PhoneCode.findOne({ email, purpose: 'verify', expiresAt: { $gt: new Date() } });
    if (!(await checkCode(row, code))) throw ApiError.badRequest('That code is not correct');
    const user = await User.findOne({ email });
    if (!user || !user.isActive) throw ApiError.badRequest('That code is not correct');
    user.emailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
    await PhoneCode.deleteMany({ email, purpose: 'verify' });
    return res.json({ user: presentUser(user), token: signToken(user) });
  }

  const phone = normalizePhone(req.body.phone);
  if (!phone) throw ApiError.badRequest('Enter the phone number and the 6-digit code');
  const row = await PhoneCode.findOne({ phone, purpose: 'verify', expiresAt: { $gt: new Date() } });
  if (!(await checkCode(row, code))) throw ApiError.badRequest('That code is not correct');
  const user = await findByPhone(phone);
  if (!user || !user.isActive) throw ApiError.badRequest('That code is not correct');
  user.phoneVerified = true;
  user.phone = phone;
  user.lastLoginAt = new Date();
  await user.save();
  await PhoneCode.deleteMany({ phone, purpose: 'verify' });
  res.json({ user: presentUser(user), token: signToken(user) });
}

export async function resendContactCode(req, res) {
  const channel = req.body.channel === 'email' || req.body.email ? 'email' : 'phone';
  if (channel === 'email') {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = email ? await User.findOne({ email }) : null;
    if (user && user.emailVerified === false) await sendEmailCode(email);
    return res.json({ message: 'If that email is waiting to be verified, we sent a new code.' });
  }
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw ApiError.badRequest('Enter a valid phone number');
  const user = await findByPhone(phone);
  if (user && user.phoneVerified === false) await sendVerifyCode(phone);
  res.json({ message: 'If that phone is waiting to be verified, we sent a new code.' });
}

async function authenticate(email, password) {
  if (!email || !password) throw ApiError.badRequest('Email or phone, and a password, are required');
  const raw = String(email).trim();
  const user = raw.includes('@')
    ? await User.findOne({ email: raw.toLowerCase() }).select('+password')
    : await findByPhone(raw).then(async (found) => (found ? User.findById(found._id).select('+password') : null));
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');
  if (user.role === 'customer' && user.phone && user.phoneVerified === false && !user.email) {
    throw ApiError.forbidden('Verify your phone number before signing in');
  }
  if (user.role === 'customer' && user.email && user.emailVerified === false && !user.phone) {
    throw ApiError.forbidden('Verify your email before signing in');
  }
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

export async function login(req, res) {
  const user = await authenticate(req.body.email, req.body.password);
  res.json({ user: presentUser(user), token: signToken(user) });
}

export async function adminLogin(req, res) {
  const user = await authenticate(req.body.email, req.body.password);
  if (!isStaff(user)) throw ApiError.forbidden('Staff access required');
  res.json({ user: presentUser(user), token: signToken(user) });
}

export async function me(req, res) {
  res.json({ user: presentUser(req.user) });
}

export async function updateMe(req, res) {
  const allowed = ['name', 'phone', 'region', 'city', 'addresses'];
  for (const key of allowed) if (req.body[key] !== undefined) req.user[key] = req.body[key];
  await req.user.save();
  res.json({ user: presentUser(req.user) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) throw ApiError.badRequest('New password must be at least 6 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword || ''))) throw ApiError.badRequest('Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
}

const RESET_OK = 'If that account is registered, we sent a 6-digit code.';

export async function forgotPassword(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);
  if (!email && !phone) throw ApiError.badRequest('Enter the email or phone number on the account');
  const user = email
    ? await User.findOne({ email, isActive: true })
    : await findByPhone(phone);
  if (user?.isActive) {
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const smsPhone = normalizePhone(user.phone);
    if (user.email) await PasswordReset.deleteMany({ email: user.email });
    else if (smsPhone) await PasswordReset.deleteMany({ phone: smsPhone });
    await PasswordReset.create({
      email: user.email || undefined,
      phone: smsPhone || undefined,
      codeHash: hashCode(code),
      tokenHash: hashCode(token),
      expiresAt,
    });
    if (smsPhone) {
      try {
        await sendSms({
          to: smsPhone,
          message: `Your EBK password reset code is ${code}. It expires in 15 minutes.`,
          reference: `reset-${smsPhone}-${expiresAt.getTime()}`,
        });
      } catch (err) {
        console.error('[sms] password reset failed:', err.message);
      }
    }
    if (user.email) {
    const link = `${env.webUrl}/reset-password?token=${token}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your EBK password',
      text: `Your EBK password reset code is ${code}. It expires in 15 minutes.\n\nOr open this link to choose a new password:\n${link}`,
      html: `<p>Your EBK password reset code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 15 minutes.</p><p><a href="${link}">Choose a new password</a></p>`,
    });
    }
  }
  res.json({ message: RESET_OK });
}

export async function resetPassword(req, res) {
  const password = String(req.body.password || '');
  if (password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');
  const token = String(req.body.token || '').trim();
  const code = String(req.body.code || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);
  let reset = null;
  if (token) {
    reset = await PasswordReset.findOne({ tokenHash: hashCode(token), expiresAt: { $gt: new Date() } });
  } else if ((email || phone) && code) {
    reset = await PasswordReset.findOne({
      ...(phone ? { phone } : { email }),
      expiresAt: { $gt: new Date() },
    });
    if (reset && reset.codeHash !== hashCode(code)) {
      reset.attempts += 1;
      if (reset.attempts >= 5) await reset.deleteOne();
      else await reset.save();
      throw ApiError.badRequest('That code is not correct');
    }
  }
  if (!reset) throw ApiError.badRequest('This reset has expired. Request a new code.');
  const found = reset.phone ? await findByPhone(reset.phone) : await User.findOne({ email: reset.email });
  const user = found ? await User.findById(found._id).select('+password') : null;
  if (!user) throw ApiError.badRequest('This reset has expired. Request a new code.');
  user.password = password;
  await user.save();
  await PasswordReset.deleteMany({ email: reset.email });
  res.json({ message: 'Password updated. You can sign in now.' });
}

export async function listWishlist(req, res) {
  const products = await Product.find({ _id: { $in: req.user.wishlist }, status: 'active' }).select('-costPrice');
  res.json({ products });
}

export async function toggleWishlist(req, res) {
  const product = await Product.findById(req.params.productId).select('_id');
  if (!product) throw ApiError.notFound('Product not found');
  if (!Array.isArray(req.user.wishlist)) req.user.wishlist = [];
  const has = req.user.wishlist.some((id) => String(id) === String(product._id));
  if (has) req.user.wishlist.pull(product._id);
  else req.user.wishlist.addToSet(product._id);
  await req.user.save();
  res.json({ user: presentUser(req.user), wished: !has });
}
