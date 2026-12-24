'use client';
import { useEffect, useState } from 'react';
import { api, getCart, saveCart } from '../../lib/api';

export default function Checkout() {
  const [cart, setCart] = useState([]);
  const [settings, setSettings] = useState({ deliveryCharge: 60, discountPercent: 0 });
  const [form, setForm] = useState({ fullName: '', phone: '', address: '', district: '', area: '', method: 'cod' });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    setCart(getCart());
    api('/settings').then(setSettings).catch(() => {});
    if (localStorage.getItem('token')) {
      api('/me').then((profile) => setForm((old) => ({
        ...old,
        fullName: profile.name || '',
        phone: profile.phone || '',
        address: profile.address || '',
        district: profile.district || '',
        area: profile.area || '',
      }))).catch(() => {});
    }
  }, []);

  const update = (next) => {
    setCart(next);
    saveCart(next);
  };
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = Math.round(subtotal * Number(settings.discountPercent || 0) / 100);
  const deliveryCharge = Number(settings.deliveryCharge || 0);
  const total = subtotal - discount + deliveryCharge;

  const submitOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!localStorage.getItem('token')) {
      location.href = '/login';
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      let idempotencyKey = sessionStorage.getItem('alloron-order-key');
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        sessionStorage.setItem('alloron-order-key', idempotencyKey);
      }
      const created = await api('/orders', 'POST', { ...form, items: cart, idempotencyKey });
      update([]);
      sessionStorage.removeItem('alloron-order-key');
      setConfirmed(created);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const setField = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const field = (key, label, type = 'text') => (
    <input className="input" required type={type} placeholder={label}
      value={form[key]} onChange={(event) => setField(key, event.target.value)} />
  );

  if (confirmed) return (
    <section className="mx-auto max-w-xl rounded-2xl border border-green-200 bg-white p-6 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-leaf">✓</div>
      <h1 className="text-3xl font-bold text-leaf">Order confirmed</h1>
      <p className="mt-2 text-slate-600">Your Cash on Delivery order has been placed.</p>
      <p className="mt-4 rounded bg-paper p-3"><b>Order ID:</b> {confirmed.orderId}</p>
      <p className="mt-2"><b>Payable amount:</b> ৳{confirmed.total}</p>
      <a className="btn mt-5 inline-block" href="/orders">Track my order</a>
    </section>
  );

  if (!cart.length) return (
    <section className="mx-auto max-w-lg rounded-2xl border bg-white p-8 text-center">
      <p className="text-5xl">🛒</p>
      <h1 className="mt-3 text-2xl font-bold">Your cart is empty</h1>
      <a className="btn mt-5 inline-block" href="/">Continue shopping</a>
    </section>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
      <section className="box">
        <h1 className="mb-3 text-2xl font-bold">Shopping cart</h1>
        {cart.map((item) => (
          <div key={item.id} className="flex gap-3 border-b py-3">
            {item.image
              ? <img src={item.image} alt={item.title} className="h-20 w-20 rounded object-cover" />
              : <div className="h-20 w-20 rounded bg-slate-100" />}
            <div className="mr-auto min-w-0">
              <p className="font-semibold">{item.title}</p>
              {item.category && <p className="text-sm text-slate-500">{item.category}</p>}
              {item.description && <p className="line-clamp-2 text-sm">{item.description}</p>}
              <p>৳{item.price} each</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <button type="button" className="rounded border px-2" aria-label={`Decrease ${item.title}`}
                  onClick={() => update(cart.map((x) => x.id === item.id ? { ...x, qty: Math.max(1, x.qty - 1) } : x))}>−</button>
                <input aria-label={`Quantity for ${item.title}`} type="number" min="1" className="input !w-16 text-center" value={item.qty}
                  onChange={(event) => update(cart.map((x) => x.id === item.id
                    ? { ...x, qty: Math.max(1, Math.floor(+event.target.value) || 1) }
                    : x))} />
                <button type="button" className="rounded border px-2" aria-label={`Increase ${item.title}`}
                  onClick={() => update(cart.map((x) => x.id === item.id ? { ...x, qty: x.qty + 1 } : x))}>+</button>
              </div>
              <span className="font-bold">৳{item.price * item.qty}</span>
              <button type="button" className="text-sm text-red-600"
                onClick={() => update(cart.filter((x) => x.id !== item.id))}>Remove</button>
            </div>
          </div>
        ))}
        <div className="mt-3 space-y-1">
          <p className="flex justify-between"><span>Products</span><b>৳{subtotal}</b></p>
          <p className="flex justify-between"><span>Delivery charge</span><b>৳{deliveryCharge}</b></p>
          <p className="flex justify-between"><span>Discount</span><b>− ৳{discount}</b></p>
          <p className="flex justify-between border-t pt-2 text-xl"><span>Final payable</span><b>৳{total}</b></p>
        </div>
      </section>

      <form onSubmit={submitOrder} className="box space-y-3">
        <h2 className="text-xl font-bold">Delivery information</h2>
        {field('fullName', 'Full name')}
        {field('phone', 'Mobile number (01...)', 'tel')}
        <textarea className="input min-h-24" required placeholder="Complete delivery address"
          value={form.address} onChange={(event) => setField('address', event.target.value)} />
        {field('district', 'District')}
        {field('area', 'Area')}
        <div className="rounded-lg border border-green-200 bg-green-50 p-3">
          <label className="flex items-center gap-2 font-semibold">
            <input type="radio" name="method" checked readOnly /> Cash on Delivery
          </label>
          <p className="mt-1 text-sm">Pay <b>৳{total}</b> in cash when the order is delivered.</p>
        </div>
        <button className="btn w-full" disabled={submitting}>
          {submitting ? 'Placing order...' : 'Place COD order'}
        </button>
        {message && <p role="alert" className="rounded bg-red-50 p-2 text-red-700">{message}</p>}
      </form>
    </div>
  );
}
