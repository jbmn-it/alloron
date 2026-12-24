require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Product, Order, StoreSettings } = require('./models');

const {
  MONGO_URI,
  JWT_SECRET,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  CLIENT_URL,
  PORT = 5000,
} = process.env;

if (!MONGO_URI) throw new Error('Set MONGO_URI in .env');
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in .env');

const app = express();
const allowedOrigins = CLIENT_URL
  ? CLIENT_URL.split(',').map((origin) => origin.trim()).filter(Boolean)
  : undefined;

app.use(cors({
  origin: allowedOrigins ? (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Origin not allowed'));
  } : true,
}));
app.use(express.json({ limit: '5mb' }));

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

const auth = (...roles) => async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const { id } = jwt.verify(token, JWT_SECRET);
    req.user = await User.findById(id);
  } catch (_) {}
  if (!req.user) return res.status(401).json({ error: 'Please log in' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed' });
  next();
};

const session = (u) => ({
  token: jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' }),
  user: { id: u.id, name: u.name, role: u.role },
});

const cleanText = (value, max = 500) => String(value || '').trim().slice(0, max);
const validBangladeshPhone = (phone) => /^01\d{9}$/.test(String(phone || '').trim());

async function getSettings() {
  return await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    { $setOnInsert: { key: 'store', deliveryCharge: 60, discountPercent: 0, categories: ['Electronics', 'Fashion', 'Grocery', 'Home', 'Beauty'] } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

async function restock(items) {
  await Promise.all(items.map((item) =>
    Product.updateOne({ _id: item.product }, { $inc: { stock: item.qty } }),
  ));
}

function makeOrderId() {
  return `ALL-${Date.now().toString().slice(-8)}-${crypto.randomBytes(3).toString('hex').toUpper}`;
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/settings', h(async (_req, res) => {
  const settings = await getSettings();
  res.json({
    deliveryCharge: settings.deliveryCharge,
    discountPercent: settings.discountPercent,
    categories: settings.categories,
  });
}));

app.post('/api/auth/register', h(async (req, res) => {
  const name = cleanText(req.body.name, 100);
  const email = cleanText(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !email || password.length < 8) {
    throw fail(400, 'Name, email and 8+ character password required');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email');
  const role = req.body.role === 'seller' ? 'seller' : 'customer';
  const u = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
    role,
  });
  res.status(201).json(session(u));
}));

app.post('/api/auth/login', h(async (req, res) => {
  const email = cleanText(req.body.email, 160).toLowerCase();
  const u = await User.findOne({ email });
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password))) {
    throw fail(401, 'Wrong email or password');
  }
  res.json(session(u));
}));

app.get('/api/me', auth(), h(async (req, res) => {
  const u = await User.findById(req.user._id).select('-password');
  res.json(u);
}));

app.patch('/api/me', auth(), h(async (req, res) => {
  const updates = {};
  if (req.body.name !== undefined) updates.name = cleanText(req.body.name, 100);
  if (req.body.phone !== undefined) updates.phone = cleanText(req.body.phone, 11);
  if (req.body.address !== undefined) updates.address = cleanText(req.body.address, 500);
  if (req.body.district !== undefined) updates.district = cleanText(req.body.district, 100);
  if (req.body.area !== undefined) updates.area = cleanText(req.body.area, 100);
  if (updates.name && updates.name.length < 2) throw fail(400, 'Name is too short');
  if (updates.phone && !validBangladeshPhone(updates.phone)) throw fail(400, 'Enter an 11-digit mobile number');
  const u = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true }).select('-password');
  res.json(u);
}));

app.get('/api/products', h(async (req, res) => {
  const filter = { active: true };
  if (req.query.q) {
    const q = cleanText(req.query.q, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
    ];
  }
  if (req.query.category) filter.category = cleanText(req.query.category, 100);
  if (req.query.minPrice !== undefined) filter.price = { $gte: Number(req.query.minPrice) };
  if (req.query.maxPrice !== undefined) {
    filter.price = { ...(filter.price || {}), $lte: Number(req.query.maxPrice) };
  }

  let sort = { createdAt: -1 };
  if (req.query.sort === 'price-asc') sort = { price: 1 };
  if (req.query.sort === 'price-desc') sort = { price: -1 };
  if (req.query.sort === 'popular') sort = { soldCount: -1, createdAt: -1 };
  if (req.query.sort === 'latest') sort = { createdAt: -1 };

  const products = await Product.find(filter)
    .sort(sort)
    .limit(100)
    .populate('seller', 'name');
  res.json(products);
}));

app.get('/api/products/:id', h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const product = await Product.findOne({ _id: req.params.id, active: true }).populate('seller', 'name');
  if (!product) throw fail(404, 'Product not found');
  const related = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    active: true,
  }).sort({ soldCount: -1 }).limit(4);
  res.json({ product, related });
}));

const pickProduct = ({ title, description, category, price, stock, image }) => ({
  title: cleanText(title, 160),
  description: cleanText(description, 2000),
  category: cleanText(category, 100),
  price: Number(price),
  stock: Number(stock),
  image: cleanText(image, 1000000),
});

const validateProduct = (body) => {
  const data = pickProduct(body);
  if (!data.title || !data.category) throw fail(400, 'Product name and category are required');
  if (!Number.isFinite(data.price) || data.price < 1) throw fail(400, 'Enter a valid price');
  if (!Number.isInteger(data.stock) || data.stock < 0) throw fail(400, 'Enter a valid stock quantity');
  return data;
};

app.post('/api/products', auth('seller', 'admin'), h(async (req, res) => {
  const data = validateProduct(req.body);
  const product = await Product.create({
    ...data,
    seller: req.user.role === 'admin' ? req.body.seller || req.user._id : req.user._id,
  });
  res.status(201).json(product);
}));

app.put('/api/products/:id', auth('seller', 'admin'), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const data = validateProduct(req.body);
  const filter = { _id: req.params.id };
  if (req.user.role === 'seller') filter.seller = req.user._id;
  const product = await Product.findOneAndUpdate(filter, data, { new: true, runValidators: true });
  if (!product) throw fail(404, 'Product not found');
  res.json(product);
}));

app.delete('/api/products/:id', auth('seller', 'admin'), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const filter = { _id: req.params.id };
  if (req.user.role === 'seller') filter.seller = req.user._id;
  const product = await Product.findOneAndUpdate(filter, { active: false }, { new: true });
  if (!product) throw fail(404, 'Product not found');
  res.json({ ok: true });
}));

app.get('/api/wishlist', auth(), h(async (req, res) => {
  const u = await User.findById(req.user._id).populate('wishlist');
  res.json(u.wishlist.filter((product) => product && product.active));
}));

app.put('/api/wishlist/:id', auth(), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const product = await Product.findOne({ _id: req.params.id, active: true });
  if (!product) throw fail(404, 'Product not found');
  const u = await User.findById(req.user._id);
  const exists = u.wishlist.some((id) => String(id) === req.params.id);
  u.wishlist = exists
    ? u.wishlist.filter((id) => String(id) !== req.params.id)
    : [...u.wishlist, product._id];
  await u.save();
  res.json({ wishlisted: !exists });
}));

app.post('/api/products/:id/reviews', auth(), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const rating = Number(req.body.rating);
  const comment = cleanText(req.body.comment, 1000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw fail(400, 'Rating must be between 1 and 5');
  const purchased = await Order.findOne({
    customer: req.user._id,
    status: 'Delivered',
    'items.product': req.params.id,
  });
  if (!purchased) throw fail(403, 'Reviews are only available after a delivered purchase');
  const product = await Product.findById(req.params.id);
  if (!product) throw fail(404, 'Product not found');
  const existing = product.reviews.find((review) => String(review.customer) === req.user.id);
  if (existing) {
    existing.rating = rating;
    existing.comment = comment;
  } else {
    product.reviews.push({ customer: req.user._id, name: req.user.name, rating, comment });
  }
  await product.save();
  res.status(existing ? 200 : 201).json(product.reviews);
}));

app.post('/api/orders', auth(), h(async (req, res) => {
  const idempotencyKey = cleanText(req.body.idempotencyKey, 100);
  if (!idempotencyKey) throw fail(400, 'Missing order submission key');

  const existing = await Order.findOne({ idempotencyKey, customer: req.user._id });
  if (existing) return res.status(200).json(existing);

  const fullName = cleanText(req.body.fullName || req.user.name, 100);
  const phone = cleanText(req.body.phone, 11);
  const address = cleanText(req.body.address, 500);
  const district = cleanText(req.body.district, 100);
  const area = cleanText(req.body.area, 100);
  if (fullName.length < 2) throw fail(400, 'Enter your full name');
  if (!validBangladeshPhone(phone)) throw fail(400, 'Enter an 11-digit mobile number');
  if (address.length < 10) throw fail(400, 'Enter a complete delivery address');
  if (!district) throw fail(400, 'Select or enter a district');
  if (!area) throw fail(400, 'Enter the delivery area');
  if (req.body.method !== 'cod') throw fail(400, 'Cash on Delivery is the available payment method');
  if (!Array.isArray(req.body.items) || !req.body.items.length) throw fail(400, 'Cart is empty');

  const quantities = new Map();
  for (const item of req.body.items) {
    const id = cleanText(item.id, 24);
    const qty = Number(item.qty);
    if (!mongoose.isValidObjectId(id)) throw fail(400, 'Invalid cart product');
    if (!Number.isInteger(qty) || qty < 1) throw fail(400, 'Invalid quantity');
    quantities.set(id, (quantities.get(id) || 0) + qty);
  }

  const taken = [];
  try {
    for (const [id, qty] of quantities) {
      const product = await Product.findOneAndUpdate(
        { _id: id, active: true, stock: { $gte: qty } },
        { $inc: { stock: -qty, soldCount: qty } },
        { new: true },
      );
      if (!product) throw fail(409, 'An item is unavailable or out of stock');
      taken.push({
        product: product._id,
        seller: product.seller,
        title: product.title,
        description: product.description,
        category: product.category,
        image: product.image,
        price: product.price,
        qty,
      });
    }

    const settings = await getSettings();
    const subtotal = taken.reduce((sum, item) => sum + item.price * item.qty, 0);
    const discount = Math.round(subtotal * Number(settings.discountPercent || 0) / 100);
    const deliveryCharge = Number(settings.deliveryCharge || 0);
    const total = subtotal - discount + deliveryCharge;

    const order = await Order.create({
      customer: req.user._id,
      orderId: makeOrderId(),
      idempotencyKey,
      fullName,
      items: taken,
      subtotal,
      deliveryCharge,
      discount,
      total,
      address,
      phone,
      district,
      area,
      status: 'Pending',
      payment: { method: 'cod', status: 'pending' },
    });
    res.status(201).json(order);
  } catch (error) {
    await restock(taken);
    throw error;
  }
}));

app.get('/api/orders/mine', auth(), h(async (req, res) => {
  res.json(await Order.find({ customer: req.user._id }).sort('-createdAt'));
}));

app.patch('/api/orders/:id/cancel', auth(), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid order');
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
  if (!order) throw fail(404, 'Order not found');
  if (!['Pending', 'Confirmed'].includes(order.status)) throw fail(400, 'This order can no longer be cancelled');
  if (order.status !== 'Cancelled') {
    await restock(order.items);
    await Promise.all(order.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { soldCount: -item.qty } }),
    ));
  }
  order.status = 'Cancelled';
  order.payment.status = 'cancelled';
  order.cancellationReason = cleanText(req.body.reason, 500) || 'Cancelled by customer';
  order.items.forEach((item) => { item.status = 'Cancelled'; });
  await order.save();
  res.json(order);
}));

app.get('/api/seller/dashboard', auth('seller'), h(async (req, res) => {
  const me = req.user.id;
  const products = await Product.find({ seller: me, active: true });
  const orders = await Order.find({ 'items.seller': me }).sort('-createdAt').lean();
  const visibleOrders = orders.map((order) => ({
    ...order,
    items: order.items.filter((item) => String(item.seller) === me),
  }));
  const sales = visibleOrders
    .filter((order) => order.status === 'Delivered')
    .reduce((sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.price * item.qty, 0), 0);
  res.json({ products, orders: visibleOrders, sales });
}));

app.patch('/api/seller/orders/:id/:item', auth('seller'), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid order');
  const order = await Order.findOne({ _id: req.params.id });
  if (!order || order.status === 'Cancelled') throw fail(404, 'No active order item found');
  const item = order?.items.id(req.params.item);
  if (!item || String(item.seller) !== req.user.id) throw fail(404, 'No order item found');
  if (!orderStatuses.includes(req.body.status)) throw fail(400, 'Invalid order status');
  item.status = req.body.status;
  await order.save();
  res.json({ ok: true });
}));

app.get('/api/admin/dashboard', auth('admin'), h(async (req, res) => {
  const [products, customers, orders] = await Promise.all([
    Product.find({ active: true }),
    User.countDocuments({ role: 'customer' }),
    Order.find().sort('-createdAt').lean(),
  ]);
  const counts = {
    pending: orders.filter((order) => order.status === 'Pending').length,
    confirmed: orders.filter((order) => order.status === 'Confirmed').length,
    delivered: orders.filter((order) => order.status === 'Delivered').length,
    cancelled: orders.filter((order) => order.status === 'Cancelled').length,
  };
  const totalSales = orders
    .filter((order) => order.status === 'Delivered')
    .reduce((sum, order) => sum + order.total, 0);
  res.json({
    metrics: {
      totalSales,
      totalOrders: orders.length,
      ...counts,
      totalCustomers: customers,
      totalProducts: products.length,
    },
    orders,
    products,
  });
}));

app.get('/api/admin/orders', auth('admin'), h(async (req, res) => {
  res.json(await Order.find().sort('-createdAt').populate('customer', 'name email phone'));
}));

app.patch('/api/admin/orders/:id/status', auth('admin'), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid order');
  const status = req.body.status;
  if (!orderStatuses.includes(status)) throw fail(400, 'Invalid order status');
  const order = await Order.findById(req.params.id);
  if (!order) throw fail(404, 'Order not found');
  if (status === 'Cancelled' && order.status === 'Delivered') {
    throw fail(400, 'Delivered orders cannot be cancelled');
  }
  if (order.status === 'Cancelled' && status !== 'Cancelled') throw fail(400, 'Cancelled orders cannot be reopened');
  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    await restock(order.items);
    await Promise.all(order.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { soldCount: -item.qty } }),
    ));
  }
  if (status === 'Delivered') order.payment.status = 'paid';
  if (status === 'Cancelled') order.payment.status = 'cancelled';
  order.status = status;
  order.items.forEach((item) => { item.status = status; });
  await order.save();
  res.json(order);
}));

app.get('/api/admin/settings', auth('admin'), h(async (_req, res) => res.json(await getSettings())));
app.patch('/api/admin/settings', auth('admin'), h(async (req, res) => {
  const deliveryCharge = Number(req.body.deliveryCharge);
  const discountPercent = Number(req.body.discountPercent);
  const categories = Array.isArray(req.body.categories)
    ? [...new Set(req.body.categories.map((category) => cleanText(category, 100)).filter(Boolean))]
    : undefined;
  if (!Number.isFinite(deliveryCharge) || deliveryCharge < 0) throw fail(400, 'Invalid delivery charge');
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw fail(400, 'Invalid discount');
  const settings = await getSettings();
  settings.deliveryCharge = deliveryCharge;
  settings.discountPercent = discountPercent;
  if (categories) settings.categories = categories;
  await settings.save();
  res.json(settings);
}));

app.get('/api/admin/customers', auth('admin'), h(async (_req, res) => {
  res.json(await User.find({ role: 'customer' }).select('-password').sort('-createdAt'));
}));

app.get('/api/admin/products', auth('admin'), h(async (_req, res) => {
  res.json(await Product.find().sort('-createdAt').populate('seller', 'name'));
}));

app.patch('/api/admin/products/:id/stock', auth('admin'), h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail(400, 'Invalid product');
  const stock = Number(req.body.stock);
  if (!Number.isInteger(stock) || stock < 0) throw fail(400, 'Invalid stock quantity');
  const product = await Product.findByIdAndUpdate(req.params.id, { stock }, { new: true, runValidators: true });
  if (!product) throw fail(404, 'Product not found');
  res.json(product);
}));

app.use((error, _req, res, _next) => {
  const status = error.status || (error.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(error.name) ? 400 : 500);
  if (status === 500) console.error(error);
  res.status(status).json({
    error: error.code === 11000
      ? 'This item or order has already been submitted'
      : status === 500 ? 'Server error' : error.message,
  });
});

mongoose.connect(MONGO_URI).then(async () => {
  await getSettings();
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const existingAdmin = await User.findOne({ email: ADMIN_EMAIL.toLowerCase().trim() });
    if (existingAdmin) {
      existingAdmin.role = 'admin';
      existingAdmin.password = await bcrypt.hash(ADMIN_PASSWORD, 12);
      await existingAdmin.save();
    } else {
      await User.create({
        name: 'Admin',
        email: ADMIN_EMAIL.toLowerCase().trim(),
        role: 'admin',
        password: await bcrypt.hash(ADMIN_PASSWORD, 12),
      });
    }
  }
  app.listen(PORT, () => console.log(`alloron API on ${PORT}`));
}).catch((error) => {
  console.error('Database connection failed:', error.message);
  process.exit(1);
});
