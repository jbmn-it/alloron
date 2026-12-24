'use client';
import { useEffect, useState } from 'react';
import { api, getCart, saveCart } from '../../lib/api';
const NUM = { bkash: process.env.NEXT_PUBLIC_BKASH, nagad: process.env.NEXT_PUBLIC_NAGAD };
export default function Checkout() {
  const [cart, setCart] = useState([]), [f, setF] = useState({ address: '', phone: '', method: 'bkash', trxId: '' }), [msg, setMsg] = useState('');
  useEffect(() => setCart(getCart()), []);
  const update = (c) => { setCart(c); saveCart(c); };
  const total = cart.reduce((s, i) => s + i.price * i.qty, 60);
  const order = async (e) => {
    e.preventDefault();
    try {
      await api('/orders', 'POST', { ...f, items: cart });
      update([]);
      setMsg(f.method === 'cod' ? 'Order placed. Pay cash when your order arrives.' : 'Order placed. We are checking your payment.');
    }
    catch (x) { setMsg(x.message); }
  };
  const field = (k, label) => <input className="input" required placeholder={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />;
  if (!cart.length) return <p>{msg || 'Your cart is empty. Add something from the shop.'}</p>;
  return (<div className="grid gap-4 md:grid-cols-2">
    <section className="box">
      {cart.map((i) => (<div key={i.id} className="flex gap-3 border-b py-3">
        {i.image && <img src={i.image} alt={i.title} className="h-20 w-20 rounded object-cover" />}
        <div className="mr-auto">
          <p className="font-semibold">{i.title}</p>
          {i.category && <p className="text-sm text-slate-500">{i.category}</p>}
          {i.description && <p className="text-sm">{i.description}</p>}
          <p>৳{i.price} each</p>
        </div>
        <input aria-label={`Quantity for ${i.title}`} type="number" min="1" className="input !w-20" value={i.qty}
          onChange={(e) => update(cart.map((x) => x.id === i.id ? { ...x, qty: Math.max(1, Math.floor(+e.target.value) || 1) } : x))} />
        <span>৳{i.price * i.qty}</span>
        <button onClick={() => update(cart.filter((x) => x.id !== i.id))}>Remove</button>
      </div>))}
      <p className="mt-2 text-xl font-bold">Total with ৳60 delivery: ৳{total}</p>
    </section>
    <form onSubmit={order} className="box space-y-3">
      {field('address', 'Delivery address')}{field('phone', 'Mobile number (01...)')}
      <select className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
        <option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="cod">Cash on Delivery</option>
      </select>
      {f.method === 'cod'
        ? <p>You will pay <b>৳{total}</b> in cash when the order is delivered.</p>
        : <><p>Send ৳{total} to <b>{NUM[f.method]}</b>, then enter the transaction ID.</p>{field('trxId', 'Transaction ID (TrxID)')}</>}
      <button className="btn w-full">Place order</button>
      <p role="alert">{msg}</p>
    </form>
  </div>);
}
