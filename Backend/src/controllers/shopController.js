import Shop from '../models/Shop.js';
import { ApiError } from '../utils/ApiError.js';

function clean(body) {
  const latitude = body.latitude === '' || body.latitude == null ? null : Number(body.latitude);
  const longitude = body.longitude === '' || body.longitude == null ? null : Number(body.longitude);
  if (latitude != null && !Number.isFinite(latitude)) throw ApiError.badRequest('Latitude must be a number');
  if (longitude != null && !Number.isFinite(longitude)) throw ApiError.badRequest('Longitude must be a number');
  return {
    name: String(body.name || '').trim(),
    address: String(body.address || '').trim(),
    phone: String(body.phone || '').trim(),
    email: String(body.email || '').trim(),
    region: String(body.region || '').trim(),
    city: String(body.city || '').trim(),
    latitude,
    longitude,
    enabled: body.enabled !== false,
    sort: Number(body.sort) || 0,
  };
}

export async function listPublic(_req, res) {
  const shops = await Shop.find({ enabled: true }).sort({ sort: 1, name: 1 });
  res.json({ shops });
}

export async function listAdmin(_req, res) {
  const shops = await Shop.find().sort({ sort: 1, name: 1 });
  res.json({ shops });
}

export async function createShop(req, res) {
  const data = clean(req.body);
  if (!data.name) throw ApiError.badRequest('Branch name is required');
  const shop = await Shop.create(data);
  res.status(201).json({ shop });
}

export async function updateShop(req, res) {
  const shop = await Shop.findById(req.params.id);
  if (!shop) throw ApiError.notFound('Shop not found');
  const data = clean({ ...shop.toObject(), ...req.body });
  if (!data.name) throw ApiError.badRequest('Branch name is required');
  Object.assign(shop, data);
  await shop.save();
  res.json({ shop });
}

export async function deleteShop(req, res) {
  const shop = await Shop.findByIdAndDelete(req.params.id);
  if (!shop) throw ApiError.notFound('Shop not found');
  res.json({ ok: true });
}
