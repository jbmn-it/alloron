const { Schema, model, Types } = require('mongoose');
const ref = (r) => ({ type: Types.ObjectId, ref: r, required: true });
exports.User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['customer', 'seller', 'admin'], default: 'customer' },
}));
exports.Product = model('Product', new Schema({
  seller: ref('User'),
  title: { type: String, required: true },
  description: String,
  category: { type: String, required: true },
  price: { type: Number, required: true, min: 1 },
  stock: { type: Number, required: true, min: 0 },
  image: String,
  active: { type: Boolean, default: true },
}, { timestamps: true }));
exports.Order = model('Order', new Schema({
  customer: ref('User'),
  items: [{ product: ref('Product'), seller: ref('User'), title: String, description: String, category: String, image: String, price: Number, qty: Number,
    status: { type: String, enum: ['pending', 'shipped', 'delivered'], default: 'pending' } }],
  total: Number,
  address: { type: String, required: true },
  phone: { type: String, required: true },
  payment: {
    method: { type: String, enum: ['bkash', 'nagad', 'cod'], required: true },
    trxId: { type: String, sparse: true, unique: true },
    status: { type: String, enum: ['checking', 'paid', 'rejected', 'cod'], default: 'checking' },
  },
}, { timestamps: true }));
