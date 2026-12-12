import crypto from 'crypto';
import User from '../models/User.js';
import PasswordReset from '../models/PasswordReset.js';
import Product from '../models/Product.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { lookupTown } from '../data/ghanaLocations.js';
import { isStaff, presentUser } from '../config/access.js';
import { sendMail } from '../services/mailer.js';
import { env } from '../config/env.js';

export async function register(req, res) {
  const { name, email, password, phone, city, region, street, landmark } = req.body;
  if (!name || !email || !password) throw ApiError.badRequest('Name, email and password are required');
  if (password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');

  const picked = String(city || '').trim();
  const pickedRegion = String(region || '').trim() || lookupTown(picked) || '';
  if (!picked || !pickedRegion) throw ApiError.badRequest('Choose your region and town. If your town is not listed, choose Other and type it.');

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  const address = {
    fullName: name,
    phone,
    region: pickedRegion,
    city: picked,
    street: String(street || '').trim(),
    landmark: String(landmark || '').trim(),
    isDefault: true,
  };
  const user = await User.create({
    name,
    email,
    password,
    phone,
    region: pickedRegion,
    city: picked,
    role: 'customer',
    addresses: [address],
  });
  res.status(201).json({ user: presentUser(user), token: signToken(user) });
}

async function authenticate(email, password) {
  if (!email || !password) throw ApiError.badRequest('Email and password are required');
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');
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

const RESET_OK = 'If that email is registered, we sent a 6-digit code and a reset link.';

function hashReset(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export async function forgotPassword(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw ApiError.badRequest('Email is required');
  const user = await User.findOne({ email, isActive: true });
  if (user) {
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await PasswordReset.deleteMany({ email });
    await PasswordReset.create({ email, codeHash: hashReset(code), tokenHash: hashReset(token), expiresAt });
    const link = `${env.webUrl}/reset-password?token=${token}`;
    const text = `Your EBK password reset code is ${code}. It expires in 15 minutes.\n\nOr open this link to choose a new password:\n${link}`;
    await sendMail({
      to: email,
      subject: 'Reset your EBK password',
      text,
      html: `<p>Your EBK password reset code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 15 minutes.</p><p><a href="${link}">Choose a new password</a></p>`,
    });
  }
  res.json({ message: RESET_OK });
}

export async function resetPassword(req, res) {
  const password = String(req.body.password || '');
  if (password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');
  const token = String(req.body.token || '').trim();
  const code = String(req.body.code || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  let reset = null;
  if (token) {
    reset = await PasswordReset.findOne({ tokenHash: hashReset(token), expiresAt: { $gt: new Date() } });
  } else if (email && code) {
    reset = await PasswordReset.findOne({ email, expiresAt: { $gt: new Date() } });
    if (reset && reset.codeHash !== hashReset(code)) {
      reset.attempts += 1;
      if (reset.attempts >= 5) await reset.deleteOne();
      else await reset.save();
      throw ApiError.badRequest('That code is not correct');
    }
  }
  if (!reset) throw ApiError.badRequest('This reset has expired. Request a new code.');
  const user = await User.findOne({ email: reset.email }).select('+password');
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
