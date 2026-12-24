'use client';
import { useEffect, useState } from 'react';
import { api, getCart, saveCart } from '../lib/api';
const CATS = ['Electronics', 'Fashion', 'Grocery', 'Home', 'Beauty'];
export default function Home() {
  const [list, setList] = useState(null), [q, setQ] = useState(''), [cat, setCat] = useState(''), [msg, setMsg] = useState('');
  useEffect(() => {
    const t = setTimeout(() => api(`/products?q=${encodeURIComponent(q)}&category=${cat}`)
      .then(setList).catch((e) => setMsg(e.message)), 300);
    return () => clearTimeout(t);
  }, [q, cat]);
  const add = (p) => {
    const c = getCart(), found = c.find((i) => i.id === p._id);
    if (found) found.qty = Math.min(found.qty + 1, p.stock);
    else c.push({ id: p._id, title: p.title, description: p.description, category: p.category, image: p.image, price: p.price, qty: 1 });
    saveCart(c); setMsg(p.title + ' added to cart');
  };
  return (<>
    <div className="flex gap-2">
      <input className="input" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="input !w-44" value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}
      </select>
    </div>
    <p role="status" className="my-2 text-leaf">{msg}</p>
    {list?.length === 0 && <p>No products found. Try another search.</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {list?.map((p) => (<article key={p._id} className="box flex flex-col">
        {p.image && <img src={p.image} alt={p.title} className="aspect-square object-cover" />}
        <h2 className="font-semibold">{p.title}</h2>
        <p className="text-sm text-slate-500">{p.seller?.name}</p>
        <p className="mb-2 text-xl font-bold text-leaf">৳{p.price}</p>
        <button className="btn mt-auto" disabled={!p.stock} onClick={() => add(p)}>{p.stock ? 'Add to cart' : 'Sold out'}</button>
      </article>))}
    </div>
  </>);
}
