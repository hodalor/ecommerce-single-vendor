import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, optionalAuth, staffOnly, requirePermission } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import * as categories from '../controllers/categoryController.js';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import * as admin from '../controllers/adminController.js';
import * as promotions from '../controllers/promotionController.js';
import * as settings from '../controllers/settingsController.js';
import * as payments from '../controllers/paymentController.js';
import { uploadImages, uploadMiddleware } from '../controllers/uploadController.js';
import * as shops from '../controllers/shopController.js';
import * as staff from '../controllers/staffController.js';
import * as sms from '../controllers/smsController.js';
import * as reviews from '../controllers/reviewController.js';
import * as support from '../controllers/supportController.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ebk-api', time: new Date() }));

// Store configuration (header, footer, branding, enabled payment methods…)
router.get('/settings', settings.publicSettings);
router.get('/shops', shops.listPublic);

// Auth
router.post('/auth/register/start', authLimiter, auth.startSignup);
router.post('/auth/register/confirm', authLimiter, auth.confirmSignup);
router.post('/auth/register', authLimiter, auth.register);
router.post('/auth/verify', authLimiter, auth.confirmSignup);
router.post('/auth/verify-phone', authLimiter, auth.confirmSignup);
router.post('/auth/resend', authLimiter, auth.resendContactCode);
router.post('/auth/resend-phone', authLimiter, auth.resendContactCode);
router.post('/auth/login', authLimiter, auth.login);
router.post('/auth/admin/login', authLimiter, auth.adminLogin);
router.post('/auth/forgot-password', authLimiter, auth.forgotPassword);
router.post('/auth/reset-password', authLimiter, auth.resetPassword);
router.get('/auth/me', protect, auth.me);
router.get('/auth/wishlist', protect, auth.listWishlist);
router.post('/auth/wishlist/:productId', protect, auth.toggleWishlist);
router.patch('/auth/me', protect, auth.updateMe);
router.patch('/auth/me/password', protect, auth.changePassword);
router.delete('/auth/me', protect, auth.deleteMe);

// Catalog (public)
router.get('/categories', optionalAuth, categories.listCategories);
router.get('/categories/:idOrSlug', categories.getCategory);
router.get('/products', optionalAuth, products.listProducts);
router.get('/products/brands', optionalAuth, products.listBrands);
router.get('/products/:idOrSlug', optionalAuth, products.getProduct);
router.get('/products/:id/reviews', reviews.listReviews);
router.post('/products/:id/reviews', protect, reviews.createReview);
router.get('/promotions', promotions.listLivePromotions);
router.get('/promotions/header', promotions.headerPromotion);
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
router.put('/payments/mtn/callback', payments.mtnCallback);
router.post('/payments/mtn/callback', payments.mtnCallback);

const supportLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
router.post('/support/chats', supportLimit, optionalAuth, support.startChat);
router.post('/support/tickets', supportLimit, optionalAuth, support.createTicket);
router.get('/support/threads', optionalAuth, support.myThreads);
router.get('/support/threads/:id', optionalAuth, support.getThread);
router.post('/support/threads/:id/messages', supportLimit, optionalAuth, support.replyThread);

// Admin
const a = Router();
const allow = (...keys) => requirePermission(...keys);
a.use(protect, staffOnly);
a.post('/uploads', uploadMiddleware, uploadImages);
a.get('/settings', allow('settings.manage'), settings.adminSettings);
a.patch('/settings', allow('settings.manage'), settings.saveSettings);
a.get('/shops', allow('shops.manage'), shops.listAdmin);
a.post('/shops', allow('shops.manage'), shops.createShop);
a.patch('/shops/:id', allow('shops.manage'), shops.updateShop);
a.delete('/shops/:id', allow('shops.manage'), shops.deleteShop);
a.get('/staff', allow('staff.manage'), staff.listStaff);
a.post('/staff', allow('staff.manage'), staff.createStaff);
a.patch('/staff/:id', allow('staff.manage'), staff.updateStaff);
a.delete('/staff/:id', allow('staff.manage'), staff.deleteStaff);
a.post('/categories', allow('categories.manage'), categories.createCategory);
a.patch('/categories/:id', allow('categories.manage'), categories.updateCategory);
a.delete('/categories/:id', allow('categories.manage'), categories.deleteCategory);
a.post('/products', allow('products.manage'), products.createProduct);
a.patch('/products/:id', allow('products.manage'), products.updateProduct);
a.delete('/products/:id', allow('products.manage'), products.deleteProduct);
a.post('/products/:id/stock', allow('products.manage'), products.adjustStock);
a.get('/promotions', allow('promotions.manage'), promotions.adminListPromotions);
a.post('/promotions', allow('promotions.manage'), promotions.createPromotion);
a.get('/promotions/:id', allow('promotions.manage'), promotions.adminGetPromotion);
a.patch('/promotions/:id', allow('promotions.manage'), promotions.updatePromotion);
a.delete('/promotions/:id', allow('promotions.manage'), promotions.deletePromotion);
a.post('/promotions/:id/combos', allow('promotions.manage'), promotions.createCombo);
a.post('/promotions/:id/products', allow('promotions.manage'), promotions.createPromoProduct);
a.patch('/combos/:id', allow('promotions.manage'), promotions.updateCombo);
a.post('/combos/:id/collage', allow('promotions.manage'), promotions.regenerateCollage);
a.delete('/combos/:id', allow('promotions.manage'), promotions.deleteCombo);
a.patch('/promo-products/:id', allow('promotions.manage'), promotions.updatePromoProduct);
a.delete('/promo-products/:id', allow('promotions.manage'), promotions.deletePromoProduct);
a.get('/orders', allow('orders.view', 'orders.manage'), orders.listOrders);
a.patch('/orders/:id', allow('orders.manage'), orders.updateOrderStatus);
a.get('/dashboard', allow('dashboard.overview', 'dashboard.finance'), admin.dashboard);
a.get('/finance', allow('finance.view', 'finance.manage'), admin.finance);
a.get('/expenses', allow('finance.view', 'finance.manage'), admin.listExpenses);
a.post('/expenses', allow('finance.manage'), admin.createExpense);
a.patch('/expenses/:id', allow('finance.manage'), admin.updateExpense);
a.delete('/expenses/:id', allow('finance.manage'), admin.deleteExpense);
a.post('/messages', allow('promotions.manage'), sms.sendPromotion);
a.get('/support/unread', allow('support.inbox', 'support.manage'), support.adminUnread);
a.get('/support/workers', allow('support.inbox', 'support.manage'), support.listWorkers);
a.get('/support', allow('support.inbox', 'support.manage'), support.adminList);
a.get('/support/:id', allow('support.inbox', 'support.manage'), support.adminGet);
a.post('/support/:id/messages', allow('support.inbox', 'support.manage'), support.adminReply);
a.patch('/support/:id', allow('support.manage', 'support.inbox'), support.adminUpdate);
a.get('/customers', allow('customers.view', 'customers.manage'), admin.listCustomers);
a.post('/customers/:id/toggle', allow('customers.manage'), admin.toggleCustomer);
a.delete('/customers/:id', allow('customers.manage'), admin.deleteCustomer);
router.use('/admin', a);

export default router;
