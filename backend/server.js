require('dotenv').config();
const express = require('express'), cors = require('cors'), mongoose = require('mongoose');
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const { User, Product, Order } = require('./models');
const { MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, CLIENT_URL, PORT = 5000 } = process.env;
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const DELIVERY = 60;
const app = express();
app.use(cors({ origin: CLIENT_URL }), express.json());

const h = (fn) => (req, res, next) => fn(req, res).catch(next);
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const auth = (...roles) => h_auth(roles);
const h_auth = (roles) => async (req, res, next) => {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET);
    req.user = await User.findById(id);
  } catch {}
  if (!req.user) return res.status(401).json({ error: 'Please log in' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed' });
  next();
};
const session = (u) => ({ token: jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' }),
  user: { id: u.id, name: u.name, role: u.role } });

app.post('/api/auth/register', h(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || String(password || '').length < 8) fail(400, 'Name, email and 8+ character password required');
  const u = await User.create({ name, email, password: await bcrypt.hash(String(password), 10),
    role: role === 'seller' ? 'seller' : 'customer' });
  res.status(201).json(session(u));
}));
app.post('/api/auth/login', h(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password))) fail(401, 'Wrong email or password');
  res.json(session(u));
}));

app.get('/api/products', h(async (req, res) => {
  const { q, category } = req.query, filter = { active: true };
  if (q) filter.title = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) filter.category = String(category);
  res.json(await Product.find(filter).sort('-createdAt').limit(60).populate('seller', 'name'));
}));
const pick = ({ title, description, category, price, stock, image }) =>
  JSON.parse(JSON.stringify({ title, description, category, price, stock, image }));
app.post('/api/products', auth('seller'), h(async (req, res) => {
  res.status(201).json(await Product.create({ ...pick(req.body), seller: req.user._id }));
}));
app.put('/api/products/:id', auth('seller'), h(async (req, res) => {
  const p = await Product.findOneAndUpdate({ _id: req.params.id, seller: req.user._id }, pick(req.body),
    { new: true, runValidators: true });
  p ? res.json(p) : fail(404, 'Product not found');
}));
app.delete('/api/products/:id', auth('seller'), h(async (req, res) => {
  await Product.updateOne({ _id: req.params.id, seller: req.user._id }, { active: false });
  res.json({ ok: true });
}));

const restock = (items) => Promise.all(items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } })));
app.post('/api/orders', auth(), h(async (req, res) => {
  const { items, address, phone, method, trxId } = req.body;
  if (!Array.isArray(items) || !items.length) fail(400, 'Cart is empty');
  if (!address || !/^01\d{9}$/.test(phone)) fail(400, 'Enter an address and 11-digit mobile number');
  if (!['bkash', 'nagad', 'cod'].includes(method)) fail(400, 'Choose a valid payment method');
  if (method !== 'cod' && !String(trxId || '').trim()) fail(400, 'Enter the bKash or Nagad TrxID');
  const taken = [];
  try {
    for (const { id, qty } of items) {
      if (!Number.isInteger(qty) || qty < 1) fail(400, 'Invalid quantity');
      const p = await Product.findOneAndUpdate({ _id: id, active: true, stock: { $gte: qty } }, { $inc: { stock: -qty } });
      if (!p) fail(409, 'An item is out of stock');
      taken.push({ product: p._id, seller: p.seller, title: p.title, description: p.description,
        category: p.category, image: p.image, price: p.price, qty });
    }
    const total = taken.reduce((s, i) => s + i.price * i.qty, DELIVERY);
    res.status(201).json(await Order.create({ customer: req.user._id, items: taken, total, address, phone,
      payment: method === 'cod'
        ? { method, trxId: `COD-${new mongoose.Types.ObjectId()}`, status: 'cod' }
        : { method, trxId: String(trxId).trim().toUpperCase(), status: 'checking' } }));
  } catch (e) { await restock(taken); throw e; }
}));
app.get('/api/orders/mine', auth(), h(async (req, res) => {
  res.json(await Order.find({ customer: req.user._id }).sort('-createdAt'));
}));

app.get('/api/seller/dashboard', auth('seller'), h(async (req, res) => {
  const me = req.user.id;
  const products = await Product.find({ seller: me, active: true });
  const orders = (await Order.find({ 'items.seller': me }).sort('-createdAt').lean())
    .map((o) => ({ _id: o._id, address: o.address, phone: o.phone, paid: o.payment.status,
      items: o.items.filter((i) => String(i.seller) === me) }));
  const sales = orders.filter((o) => o.paid === 'paid').flatMap((o) => o.items).reduce((s, i) => s + i.price * i.qty, 0);
  res.json({ products, orders, sales });
}));
app.patch('/api/seller/orders/:id/:item', auth('seller'), h(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, 'payment.status': { $in: ['paid', 'cod'] } });
  const item = o?.items.id(req.params.item);
  if (!item || String(item.seller) !== req.user.id) fail(404, 'No paid order item found');
  item.status = req.body.status;
  await o.save();
  res.json({ ok: true });
}));

app.get('/api/admin/payments', auth('admin'), h(async (req, res) => {
  res.json(await Order.find({ 'payment.status': 'checking' }));
}));
app.patch('/api/admin/payments/:id', auth('admin'), h(async (req, res) => {
  const status = req.body.approve === true ? 'paid' : 'rejected';
  const o = await Order.findOneAndUpdate({ _id: req.params.id, 'payment.status': 'checking' }, { 'payment.status': status });
  if (!o) fail(404, 'Already reviewed');
  if (status === 'rejected') await restock(o.items);
  res.json({ ok: true });
}));

app.use((e, req, res, next) => {
  const status = e.status || (e.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(e.name) ? 400 : 500);
  if (status === 500) console.error(e);
  res.status(status).json({ error: e.code === 11000 ? 'That email or TrxID is already used' : status === 500 ? 'Server error' : e.message });
});

mongoose.connect(MONGO_URI).then(async () => {
  if (ADMIN_EMAIL && ADMIN_PASSWORD) await User.updateOne({ email: ADMIN_EMAIL.toLowerCase() },
    { name: 'Admin', role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10) }, { upsert: true });
  app.listen(PORT, () => console.log('alloron API on ' + PORT));
});
