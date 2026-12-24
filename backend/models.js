const { Schema, model, Types } = require('mongoose');
const ref = (r) => ({ type: Types.ObjectId, ref: r, required: true });
exports.User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['customer', 'seller', 'admin'], default: 'customer' },
  phone: String,
  address: String,
  district: String,
  area: String,
  wishlist: [{ type: Types.ObjectId, ref: 'Product' }],
}, { timestamps: true }));
exports.Product = model('Product', new Schema({
  seller: ref('User'),
  title: { type: String, required: true },
  description: String,
  category: { type: String, required: true },
  price: { type: Number, required: true, min: 1 },
  stock: { type: Number, required: true, min: 0 },
  image: String,
  active: { type: Boolean, default: true },
  soldCount: { type: Number, default: 0, min: 0 },
  reviews: [{
    customer: ref('User'),
    name: String,
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
  }],
}, { timestamps: true }));
exports.Order = model('Order', new Schema({
  customer: ref('User'),
  orderId: { type: String, required: true, unique: true, index: true },
  idempotencyKey: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true },
  items: [{ product: ref('Product'), seller: ref('User'), title: String, description: String, category: String, image: String, price: Number, qty: Number,
    status: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending' } }],
  subtotal: { type: Number, required: true, min: 0 },
  deliveryCharge: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  address: { type: String, required: true },
  phone: { type: String, required: true },
  district: { type: String, required: true, trim: true },
  area: { type: String, required: true, trim: true },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending', index: true },
  cancellationReason: String,
  payment: {
    method: { type: String, enum: ['cod'], required: true, default: 'cod' },
    status: { type: String, enum: ['pending', 'paid', 'cancelled'], default: 'pending' },
  },
}, { timestamps: true }));
exports.StoreSettings = model('StoreSettings', new Schema({
  key: { type: String, required: true, unique: true, default: 'store' },
  deliveryCharge: { type: Number, min: 0, default: 60 },
  discountPercent: { type: Number, min: 0, max: 100, default: 0 },
  categories: [{ type: String, trim: true }],
}, { timestamps: true }));
