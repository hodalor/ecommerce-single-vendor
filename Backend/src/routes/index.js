import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, optionalAuth, adminOnly } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import * as categories from '../controllers/categoryController.js';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import * as admin from '../controllers/adminController.js';
import * as promotions from '../controllers/promotionController.js';
import * as settings from '../controllers/settingsController.js';
import * as payments from '../controllers/paymentController.js';
import { uploadImages, uploadMiddleware } from '../controllers/uploadController.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ebk-api', time: new Date() }));

// Store configuration (header, footer, branding, enabled payment methods…)
router.get('/settings', settings.publicSettings);

// Auth
router.post('/auth/register', authLimiter, auth.register);
router.post('/auth/login', authLimiter, auth.login);
router.post('/auth/admin/login', authLimiter, auth.adminLogin);
router.get('/auth/me', protect, auth.me);
router.patch('/auth/me', protect, auth.updateMe);
router.patch('/auth/me/password', protect, auth.changePassword);

// Catalog (public)
router.get('/categories', optionalAuth, categories.listCategories);
router.get('/categories/:idOrSlug', categories.getCategory);
router.get('/products', optionalAuth, products.listProducts);
router.get('/products/brands', products.listBrands);
router.get('/products/:idOrSlug', optionalAuth, products.getProduct);
router.get('/promotions', promotions.listLivePromotions);
router.get('/combos/:id', promotions.getPublicCombo);

// Customer orders & payments
router.post('/orders/quote', orders.quote);
router.post('/orders', protect, orders.createOrder);
router.get('/orders/mine', protect, orders.myOrders);
router.get('/orders/:id', protect, orders.getOrder);
router.post('/orders/:id/cancel', protect, orders.cancelMyOrder);
router.post('/orders/:id/pay', protect, orders.payOrder);
router.get('/payments/verify/:reference', protect, orders.verifyPayment);
router.post('/payments/paystack/webhook', payments.paystackWebhook);

// Admin
const a = Router();
a.use(protect, adminOnly);
a.post('/uploads', uploadMiddleware, uploadImages);
a.get('/settings', settings.adminSettings);
a.patch('/settings', settings.saveSettings);
a.post('/categories', categories.createCategory);
a.patch('/categories/:id', categories.updateCategory);
a.delete('/categories/:id', categories.deleteCategory);
a.post('/products', products.createProduct);
a.patch('/products/:id', products.updateProduct);
a.delete('/products/:id', products.deleteProduct);
a.post('/products/:id/stock', products.adjustStock);
a.get('/promotions', promotions.adminListPromotions);
a.post('/promotions', promotions.createPromotion);
a.get('/promotions/:id', promotions.adminGetPromotion);
a.patch('/promotions/:id', promotions.updatePromotion);
a.delete('/promotions/:id', promotions.deletePromotion);
a.post('/promotions/:id/combos', promotions.createCombo);
a.patch('/combos/:id', promotions.updateCombo);
a.post('/combos/:id/collage', promotions.regenerateCollage);
a.delete('/combos/:id', promotions.deleteCombo);
a.get('/orders', orders.listOrders);
a.patch('/orders/:id', orders.updateOrderStatus);
a.get('/dashboard', admin.dashboard);
a.get('/finance', admin.finance);
a.get('/expenses', admin.listExpenses);
a.post('/expenses', admin.createExpense);
a.patch('/expenses/:id', admin.updateExpense);
a.delete('/expenses/:id', admin.deleteExpense);
a.get('/customers', admin.listCustomers);
a.post('/customers/:id/toggle', admin.toggleCustomer);
router.use('/admin', a);

export default router;
