import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { lookupTown } from '../data/ghanaLocations.js';
import { isStaff, presentUser } from '../config/access.js';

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
