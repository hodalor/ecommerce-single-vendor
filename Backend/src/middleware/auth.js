import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { can, isStaff } from '../config/access.js';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.id);
    return user && user.isActive ? user : null;
  } catch {
    return null;
  }
}

export async function protect(req, _res, next) {
  const user = await resolveUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user;
  next();
}

export async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}

export function staffOnly(req, _res, next) {
  if (!isStaff(req.user)) throw ApiError.forbidden('Staff access required');
  next();
}

export function requirePermission(...keys) {
  return (req, _res, next) => {
    if (!keys.some((key) => can(req.user, key))) throw ApiError.forbidden('You do not have access to this');
    next();
  };
}

export function adminOnly(req, _res, next) {
  if (!isStaff(req.user)) throw ApiError.forbidden('Admin access required');
  next();
}
