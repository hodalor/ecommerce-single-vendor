import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { PERMISSIONS, ROLES, STAFF_ROLES, presentUser } from '../config/access.js';
import { deleteAccount } from '../services/accountDeletion.js';

function catalog() {
  return {
    roles: Object.entries(ROLES).map(([key, role]) => ({
      key,
      label: role.label,
      description: role.description,
      permissions: role.permissions,
    })),
    permissions: PERMISSIONS,
  };
}

export async function listStaff(_req, res) {
  const staff = await User.find({ role: { $in: STAFF_ROLES } }).sort({ name: 1 });
  res.json({
    staff: staff.map((user) => presentUser(user)),
    ...catalog(),
  });
}

export async function createStaff(req, res) {
  const { name, email, password, role, permissions } = req.body;
  if (!name || !email || !password) throw ApiError.badRequest('Name, email and password are required');
  if (!STAFF_ROLES.includes(role)) throw ApiError.badRequest('Choose a role');
  if (password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with this email already exists');
  const user = await User.create({
    name,
    email,
    password,
    role,
    permissions: role === 'admin' ? [] : requiredPermissions(permissions),
  });
  res.status(201).json({ user: presentUser(user) });
}

export async function updateStaff(req, res) {
  const user = await User.findOne({ _id: req.params.id, role: { $in: STAFF_ROLES } });
  if (!user) throw ApiError.notFound('Staff member not found');
  if (req.body.role && !STAFF_ROLES.includes(req.body.role)) throw ApiError.badRequest('Choose a role');
  if (user.role === 'admin' && req.body.role && req.body.role !== 'admin') {
    const owners = await User.countDocuments({ role: 'admin', isActive: true });
    if (owners <= 1) throw ApiError.badRequest('Keep at least one owner account');
  }
  if (req.body.name) user.name = req.body.name;
  if (req.body.role) user.role = req.body.role;
  if (req.body.isActive != null) user.isActive = Boolean(req.body.isActive);
  if (req.body.isActive === false && user.role === 'admin') {
    const others = await User.countDocuments({ role: 'admin', isActive: true, _id: { $ne: user._id } });
    if (!others) throw ApiError.badRequest('Keep at least one owner account');
  }
  if (user.role === 'admin') user.permissions = [];
  else if (Array.isArray(req.body.permissions)) user.permissions = requiredPermissions(req.body.permissions);
  if (req.body.password) {
    if (req.body.password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');
    user.password = req.body.password;
  }
  await user.save();
  res.json({ user: presentUser(user) });
}

export async function deleteStaff(req, res) {
  const user = await User.findOne({ _id: req.params.id, role: { $in: STAFF_ROLES } });
  if (!user) throw ApiError.notFound('Staff member not found');
  await deleteAccount({ user, remark: req.body.remark, deletedBy: req.user._id });
  res.json({ message: 'Account deleted' });
}

function sanitize(list) {
  const allowed = new Set(PERMISSIONS.map((p) => p.key));
  return [...new Set((list || []).filter((key) => allowed.has(key)))];
}

function requiredPermissions(list) {
  const picked = sanitize(list);
  if (!picked.length) throw ApiError.badRequest('Pick at least one thing this person can do');
  return picked;
}
