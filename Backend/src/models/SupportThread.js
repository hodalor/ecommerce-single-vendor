import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    authorRole: { type: String, enum: ['customer', 'guest', 'staff'], required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, trim: true, default: '' },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const historySchema = new mongoose.Schema(
  {
    from: String,
    to: { type: String, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const threadSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['chat', 'ticket'], required: true, index: true },
    number: { type: String, required: true, unique: true },
    subject: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['open', 'assigned', 'in_progress', 'waiting', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    guest: {
      name: String,
      phone: String,
      email: String,
      sessionId: { type: String, index: true },
    },
    contactPhone: { type: String, trim: true, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    assignedAt: Date,
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, default: '' },
    adminUnread: { type: Number, default: 0 },
    customerUnread: { type: Number, default: 0 },
    messages: [messageSchema],
    statusHistory: [historySchema],
  },
  { timestamps: true }
);

threadSchema.index({ kind: 1, lastMessageAt: -1 });
threadSchema.index({ 'guest.sessionId': 1, kind: 1 });

threadSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const counterSchema = new mongoose.Schema({ _id: String, seq: Number });
const Counter = mongoose.models.SupportCounter || mongoose.model('SupportCounter', counterSchema);

export async function nextSupportNumber(kind) {
  const key = kind === 'ticket' ? 'ticket' : 'chat';
  const doc = await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { upsert: true, new: true });
  const prefix = kind === 'ticket' ? 'EBK' : 'CHAT';
  return `${prefix}-${String(doc.seq).padStart(4, '0')}`;
}

export const SUPPORT_STATUSES = ['open', 'assigned', 'in_progress', 'waiting', 'resolved', 'closed'];
export const STATUS_LABELS = {
  open: 'Open',
  assigned: 'Assigned',
  in_progress: 'In progress',
  waiting: 'Waiting on you',
  resolved: 'Resolved',
  closed: 'Closed',
};

export default mongoose.model('SupportThread', threadSchema);
