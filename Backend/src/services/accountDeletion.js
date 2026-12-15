import User from '../models/User.js';
import AccountDeletion from '../models/AccountDeletion.js';
import { ApiError } from '../utils/ApiError.js';

export async function deleteAccount({ user, remark, deletedBy, allowSelf = false }) {
  const note = String(remark || '').trim();
  if (note.length < 3) throw ApiError.badRequest('Add a remark before deleting this account');
  if (!allowSelf && String(deletedBy) === String(user._id)) throw ApiError.badRequest('You cannot delete the account you are signed in with');
  if (allowSelf && user.role !== 'customer') throw ApiError.forbidden('Staff accounts are removed by an owner');
  if (user.role === 'admin') {
    const owners = await User.countDocuments({ role: 'admin', isActive: true, _id: { $ne: user._id } });
    if (!owners) throw ApiError.badRequest('Keep at least one owner account');
  }
  await AccountDeletion.create({
    user: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    remark: note.slice(0, 500),
    deletedBy,
  });
  await User.deleteOne({ _id: user._id });
}
