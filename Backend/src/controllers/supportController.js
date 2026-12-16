import User from '../models/User.js';
import SupportThread, {
  nextSupportNumber,
  SUPPORT_STATUSES,
  STATUS_LABELS,
} from '../models/SupportThread.js';
import { ApiError, paginate } from '../utils/ApiError.js';
import { can, isStaff, STAFF_ROLES } from '../config/access.js';
import { sendSms, normalizePhone } from '../services/sms.js';

const POPULATE = [
  { path: 'assignedTo', select: 'name role' },
  { path: 'customer', select: 'name phone email' },
];

function sessionOf(req) {
  return String(req.body?.sessionId || req.query?.sessionId || req.headers['x-support-session'] || '').trim();
}

function canRead(thread, req) {
  if (isStaff(req.user) && can(req.user, 'support.inbox')) return true;
  if (req.user && thread.customer && String(thread.customer._id || thread.customer) === String(req.user._id)) return true;
  const session = sessionOf(req);
  return Boolean(session && thread.guest?.sessionId && thread.guest.sessionId === session);
}

function present(thread) {
  const json = typeof thread.toJSON === 'function' ? thread.toJSON() : { ...thread };
  if (json.guest) {
    const { sessionId: _hidden, ...guest } = json.guest;
    json.guest = guest;
  }
  json.statusLabel = STATUS_LABELS[json.status] || json.status;
  return json;
}

function preview(body) {
  return String(body || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

async function notify(thread, text) {
  const phone = normalizePhone(thread.contactPhone);
  if (!phone) return;
  try {
    await sendSms({ to: phone, message: text, reference: `tkt-${thread.number}` });
  } catch (err) {
    console.error('[support sms]', err.message);
  }
}

function pushMessage(thread, { authorRole, author, authorName, body }) {
  const text = String(body || '').trim();
  if (!text) throw ApiError.badRequest('Write a message');
  if (text.length > 2000) throw ApiError.badRequest('Message is too long');
  thread.messages.push({ authorRole, author, authorName: authorName || '', body: text });
  thread.lastMessageAt = new Date();
  thread.lastMessagePreview = preview(text);
  if (authorRole === 'staff') {
    thread.adminUnread = 0;
    thread.customerUnread += 1;
  } else {
    thread.adminUnread += 1;
    thread.customerUnread = 0;
    if (thread.status === 'resolved' || thread.status === 'closed') thread.status = 'open';
  }
}

export async function startChat(req, res) {
  const body = String(req.body?.body || '').trim();
  const sessionId = sessionOf(req);
  if (!req.user && !sessionId) throw ApiError.badRequest('Missing chat session');
  if (!body) throw ApiError.badRequest('Write a message');

  const filter = { kind: 'chat', status: { $nin: ['closed'] } };
  if (req.user) filter.customer = req.user._id;
  else filter['guest.sessionId'] = sessionId;

  let thread = await SupportThread.findOne(filter).sort({ lastMessageAt: -1 });
  const name = String(req.body?.name || req.user?.name || 'Guest').trim().slice(0, 80);
  const phone = normalizePhone(req.body?.phone || req.user?.phone || '');

  if (!thread) {
    thread = await SupportThread.create({
      kind: 'chat',
      number: await nextSupportNumber('chat'),
      subject: 'Live chat',
      status: 'open',
      customer: req.user?._id,
      guest: req.user ? undefined : { name, phone, sessionId },
      contactPhone: phone,
      statusHistory: [{ to: 'open', at: new Date() }],
      messages: [],
      lastMessageAt: new Date(),
    });
  } else if (phone && !thread.contactPhone) {
    thread.contactPhone = phone;
  }

  pushMessage(thread, {
    authorRole: req.user ? 'customer' : 'guest',
    author: req.user?._id,
    authorName: name,
    body,
  });
  await thread.save();
  await thread.populate(POPULATE);
  res.status(201).json({ thread: present(thread) });
}

export async function createTicket(req, res) {
  const subject = String(req.body?.subject || '').trim().slice(0, 140);
  const body = String(req.body?.body || '').trim();
  const name = String(req.body?.name || req.user?.name || '').trim().slice(0, 80);
  const phone = normalizePhone(req.body?.phone || req.user?.phone || '');
  const sessionId = sessionOf(req);
  if (!subject) throw ApiError.badRequest('Give the ticket a subject');
  if (!body) throw ApiError.badRequest('Describe the issue');
  if (!req.user && !phone) throw ApiError.badRequest('Add a phone number so we can reach you');
  if (!req.user && !sessionId) throw ApiError.badRequest('Missing session');

  const thread = await SupportThread.create({
    kind: 'ticket',
    number: await nextSupportNumber('ticket'),
    subject,
    status: 'open',
    customer: req.user?._id,
    guest: req.user ? undefined : { name: name || 'Guest', phone, email: String(req.body?.email || '').trim(), sessionId },
    contactPhone: phone,
    statusHistory: [{ to: 'open', at: new Date() }],
    messages: [],
    lastMessageAt: new Date(),
  });
  pushMessage(thread, {
    authorRole: req.user ? 'customer' : 'guest',
    author: req.user?._id,
    authorName: name || req.user?.name || 'Guest',
    body,
  });
  await thread.save();
  await notify(thread, `EBK ticket ${thread.number} received: ${subject}. We'll update you here and by SMS.`);
  await thread.populate(POPULATE);
  res.status(201).json({ thread: present(thread) });
}

export async function myThreads(req, res) {
  const sessionId = sessionOf(req);
  const filter = {};
  if (req.user) filter.customer = req.user._id;
  else if (sessionId) filter['guest.sessionId'] = sessionId;
  else return res.json({ threads: [] });
  if (req.query.kind) filter.kind = req.query.kind;
  const threads = await SupportThread.find(filter)
    .sort({ lastMessageAt: -1 })
    .limit(50)
    .populate(POPULATE);
  res.json({ threads: threads.map(present) });
}

async function loadReadable(req) {
  const thread = await SupportThread.findById(req.params.id).populate(POPULATE);
  if (!thread || !canRead(thread, req)) throw ApiError.notFound('Conversation not found');
  return thread;
}

export async function getThread(req, res) {
  const thread = await loadReadable(req);
  const mark = req.query.mark;
  if (mark === 'customer' && thread.customerUnread) {
    thread.customerUnread = 0;
    await thread.save();
  }
  res.json({ thread: present(thread) });
}

export async function replyThread(req, res) {
  const thread = await loadReadable(req);
  if (thread.status === 'closed') throw ApiError.badRequest('This conversation is closed');
  const staffReply = isStaff(req.user) && can(req.user, 'support.inbox');
  pushMessage(thread, {
    authorRole: staffReply ? 'staff' : req.user ? 'customer' : 'guest',
    author: req.user?._id,
    authorName: req.user?.name || String(req.body?.name || 'Guest').trim(),
    body: req.body?.body,
  });
  if (staffReply && thread.kind === 'ticket') {
    await notify(thread, `EBK ${thread.number}: ${preview(req.body.body)}. Open the app or site to reply.`);
  }
  await thread.save();
  await thread.populate(POPULATE);
  res.json({ thread: present(thread) });
}

export async function adminList(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.assigned === 'me') filter.assignedTo = req.user._id;
  if (req.query.assigned === 'unassigned') filter.assignedTo = { $in: [null, undefined] };
  if (req.query.q) {
    const q = String(req.query.q).trim();
    filter.$or = [
      { number: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { subject: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { lastMessagePreview: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { 'guest.name': new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { 'guest.phone': new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { contactPhone: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
    ];
  }
  const [rows, total, unread] = await Promise.all([
    SupportThread.find(filter).sort({ lastMessageAt: -1 }).skip(skip).limit(limit).populate(POPULATE),
    SupportThread.countDocuments(filter),
    SupportThread.aggregate([{ $group: { _id: null, chats: { $sum: '$adminUnread' } } }]),
  ]);
  res.json({
    threads: rows.map(present),
    total,
    page,
    pages: Math.ceil(total / limit),
    unread: unread[0]?.chats || 0,
  });
}

export async function adminUnread(_req, res) {
  const [agg, latest] = await Promise.all([
    SupportThread.aggregate([
      { $match: { adminUnread: { $gt: 0 } } },
      { $group: { _id: '$kind', count: { $sum: '$adminUnread' }, threads: { $sum: 1 } } },
    ]),
    SupportThread.find({ adminUnread: { $gt: 0 } })
      .sort({ lastMessageAt: -1 })
      .limit(8)
      .select('kind number subject lastMessagePreview lastMessageAt adminUnread status'),
  ]);
  const byKind = Object.fromEntries(agg.map((row) => [row._id, { messages: row.count, threads: row.threads }]));
  const messages = agg.reduce((s, row) => s + row.count, 0);
  res.json({ messages, threads: agg.reduce((s, row) => s + row.threads, 0), byKind, latest });
}

export async function adminGet(req, res) {
  const thread = await SupportThread.findById(req.params.id).populate(POPULATE);
  if (!thread) throw ApiError.notFound('Conversation not found');
  if (thread.adminUnread) {
    thread.adminUnread = 0;
    await thread.save();
  }
  res.json({ thread: present(thread), statuses: SUPPORT_STATUSES, statusLabels: STATUS_LABELS });
}

export async function adminReply(req, res) {
  const thread = await SupportThread.findById(req.params.id).populate(POPULATE);
  if (!thread) throw ApiError.notFound('Conversation not found');
  if (thread.status === 'closed') throw ApiError.badRequest('This conversation is closed');
  pushMessage(thread, {
    authorRole: 'staff',
    author: req.user._id,
    authorName: req.user.name,
    body: req.body?.body,
  });
  if (!thread.assignedTo) {
    thread.assignedTo = req.user._id;
    thread.assignedAt = new Date();
    if (thread.status === 'open') {
      thread.statusHistory.push({ from: 'open', to: 'in_progress', by: req.user._id, byName: req.user.name, at: new Date() });
      thread.status = 'in_progress';
    }
  }
  await thread.save();
  if (thread.kind === 'ticket') {
    await notify(thread, `EBK ${thread.number}: ${preview(req.body.body)}. Open the app or site to reply.`);
  }
  await thread.populate(POPULATE);
  res.json({ thread: present(thread) });
}

export async function adminUpdate(req, res) {
  const thread = await SupportThread.findById(req.params.id).populate(POPULATE);
  if (!thread) throw ApiError.notFound('Conversation not found');
  const { status, assignedTo } = req.body || {};

  if (assignedTo !== undefined) {
    if (!assignedTo) {
      thread.assignedTo = undefined;
      thread.assignedAt = undefined;
    } else {
      const worker = await User.findOne({ _id: assignedTo, role: { $in: STAFF_ROLES }, isActive: true });
      if (!worker) throw ApiError.badRequest('Choose a staff member');
      thread.assignedTo = worker._id;
      thread.assignedAt = new Date();
      if (thread.status === 'open') {
        thread.statusHistory.push({
          from: 'open',
          to: 'assigned',
          by: req.user._id,
          byName: req.user.name,
          at: new Date(),
        });
        thread.status = 'assigned';
      }
      await notify(
        thread,
        `EBK ${thread.number} was assigned to ${worker.name}. Status: ${STATUS_LABELS[thread.status]}.`
      );
    }
  }

  if (status) {
    if (!SUPPORT_STATUSES.includes(status)) throw ApiError.badRequest('Unknown status');
    if (status !== thread.status) {
      thread.statusHistory.push({
        from: thread.status,
        to: status,
        by: req.user._id,
        byName: req.user.name,
        note: String(req.body?.note || '').trim().slice(0, 200),
        at: new Date(),
      });
      thread.status = status;
      await notify(thread, `EBK ${thread.number} is now ${STATUS_LABELS[status]}.`);
    }
  }

  await thread.save();
  await thread.populate(POPULATE);
  res.json({ thread: present(thread) });
}

export async function listWorkers(_req, res) {
  const workers = await User.find({ role: { $in: STAFF_ROLES }, isActive: true })
    .select('name role')
    .sort({ name: 1 });
  res.json({ workers });
}
