'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
export default function Dashboard() {
  const [role, setRole] = useState(''), [data, setData] = useState(null), [msg, setMsg] = useState('');
  const load = (r) => api(r === 'admin' ? '/admin/payments' : '/seller/dashboard').then(setData).catch((e) => setMsg(e.message));
  useEffect(() => { const r = localStorage.getItem('role'); setRole(r); load(r); }, []);
  const act = (...a) => api(...a).then(() => { setMsg('Saved'); load(role); }).catch((e) => setMsg(e.message));
  if (!data) return <p>{msg || 'Loading'}</p>;
  if (role === 'admin') return (<div className="space-y-3"><p>{msg}</p>
    {!data.length && <p>No payments waiting.</p>}
    {data.map((o) => (<div key={o._id} className="box flex flex-wrap items-center gap-3">
      <span className="mr-auto">{o.payment.method} {o.payment.trxId ? o.payment.trxId + ' - ' : ''}৳{o.total} from {o.phone}</span>
      <button className="btn" onClick={() => act('/admin/payments/' + o._id, 'PATCH', { approve: true })}>Approve</button>
      <button onClick={() => act('/admin/payments/' + o._id, 'PATCH', { approve: false })}>Reject</button>
    </div>))}
  </div>);
  const add = (e) => { e.preventDefault(); act('/products', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); };
  return (<div className="space-y-4">
    <h1 className="text-2xl font-bold">Paid sales: ৳{data.sales}</h1><p>{msg}</p>
    <form onSubmit={add} className="box grid gap-2 md:grid-cols-3">
      <input name="title" className="input" placeholder="Product name" required />
      <input name="description" className="input" placeholder="Product details / description" />
      <select name="category" className="input">{['Electronics', 'Fashion', 'Grocery', 'Home', 'Beauty'].map((c) => <option key={c}>{c}</option>)}</select>
      <input name="price" type="number" min="1" className="input" placeholder="Price (৳)" required />
      <input name="stock" type="number" min="0" className="input" placeholder="Stock" required />
      <input name="image" type="url" className="input" placeholder="Image link" />
      <button className="btn">Add product</button>
    </form>
    {data.products.map((p) => (<div key={p._id} className="box flex gap-3">
      <span className="mr-auto">{p.title}: ৳{p.price}, {p.stock} in stock</span>
      <button onClick={() => { const s = prompt('New stock', p.stock); if (s !== null) act('/products/' + p._id, 'PUT', { stock: s }); }}>Edit stock</button>
      <button onClick={() => act('/products/' + p._id, 'DELETE')}>Delete</button>
    </div>))}
    <h2 className="text-xl font-bold">Orders</h2>
    {data.orders.map((o) => (<div key={o._id} className="box">
      <p>{o.address}, {o.phone} (payment {o.paid})</p>
      {o.items.map((i) => (<div key={i._id} className="flex gap-3 border-b py-3">
        {i.image && <img src={i.image} alt={i.title} className="h-20 w-20 rounded object-cover" />}
        <div className="mr-auto">
          <p className="font-semibold">{i.title} × {i.qty}</p>
          {i.category && <p className="text-sm text-slate-500">{i.category}</p>}
          {i.description && <p className="text-sm">{i.description}</p>}
          <p>৳{i.price} each · Subtotal ৳{i.price * i.qty}</p>
        </div>
        <label className="flex items-center gap-2">Delivery
          <select disabled={!['paid', 'cod'].includes(o.paid)} value={i.status} onChange={(e) => act(`/seller/orders/${o._id}/${i._id}`, 'PATCH', { status: e.target.value })}>
            <option>pending</option><option>shipped</option><option>delivered</option>
          </select>
        </label>
      </div>))}
    </div>))}
  </div>);
}
