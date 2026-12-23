import mongoose from 'mongoose';

export const ORDER_STATUSES = ['awaiting_payment', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_METHODS = ['cash_on_delivery', 'mobile_money', 'card'];
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];

const componentSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    image: String,
    quantity: Number,
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['product', 'combo'], default: 'product' },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    combo: { type: mongoose.Schema.Types.ObjectId, ref: 'Combo' },
    name: String,
    image: String,
    price: Number,
    costPrice: Number,
    quantity: { type: Number, min: 1 },
    // Per-combo quantities of each product; stock moves by component.quantity * item.quantity.
    components: [componentSchema],
  },
  { _id: false }
);

const statusEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      region: { type: String, required: true },
      city: { type: String, required: true },
      street: { type: String, required: true },
      landmark: String,
    },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash_on_delivery' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    paidAt: Date,
    payment: {
      channel: String,
      reference: { type: String, index: true, sparse: true },
      references: [{ type: String }],
      authorizationUrl: String,
      expiresAt: Date,
      attempts: { type: Number, default: 0 },
      gatewayChannel: String,
      amountPaid: Number,
      payerPhone: String,
      lastStatus: String,
      failureReason: String,
      financialTransactionId: String,
    },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    statusHistory: [statusEventSchema],
    notes: String,
    channel: { type: String, enum: ['web', 'mobile', 'admin'], default: 'web' },
  },
  { timestamps: true }
);

orderSchema.pre('validate', function () {
  if (!this.orderNumber) {
    const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.orderNumber = `EBK-${date}-${rand}`;
  }
});

export default mongoose.model('Order', orderSchema);
