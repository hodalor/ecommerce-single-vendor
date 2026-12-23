import multer from 'multer';
import { saveImage, storageDriver } from '../services/storage.js';
import { ApiError } from '../utils/ApiError.js';

const FOLDERS = ['products', 'categories', 'branding', 'brands', 'promotions', 'banners', 'misc'];

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(ApiError.badRequest(`${file.originalname} is not an image`));
  },
}).array('files', 10);

export async function uploadImages(req, res) {
  if (!req.files?.length) throw ApiError.badRequest('No images received');
  const folder = FOLDERS.includes(req.body.folder) ? req.body.folder : 'misc';
  const maxSize = folder === 'branding' ? 800 : folder === 'banners' ? 1920 : 1600;
  const urls = await Promise.all(req.files.map((f) => saveImage(f.buffer, { folder, maxSize, req })));
  res.status(201).json({ urls, driver: storageDriver });
}
