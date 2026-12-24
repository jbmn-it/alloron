'use client';
import { useEffect, useState } from 'react';
import { api, getCart, saveCart } from '../lib/api';
import Link from 'next/link';
const CATS = ['Electronics', 'Fashion', 'Grocery', 'Home', 'Beauty'];
export default function Home() {
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState('latest');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [wishlisted, setWishlisted] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api(`/products?q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}&sort=${sort}`)
        .then((data) => { setList(data); setMsg(''); })
        .catch((e) => setMsg(e.message))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q, cat, sort]);

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api('/wishlist').then((items) => setWishlisted(items.map((item) => item._id))).catch(() => {});
  }, []);

  const add = (p) => {
    const c = getCart(), found = c.find((i) => i.id === p._id);
    if (found) found.qty = Math.min(found.qty + 1, p.stock);
    else c.push({ id: p._id, title: p.title, description: p.description, category: p.category, image: p.image, price: p.price, qty: 1 });
    saveCart(c); setMsg(p.title + ' added to cart');
  };

  const toggleWishlist = async (id) => {
    if (!localStorage.getItem('token')) {
      location.href = '/login';
      return;
    }
    try {
      const data = await api('/wishlist/' + id, 'PUT');
      setWishlisted((ids) => data.wishlisted ? [...ids, id] : ids.filter((x) => x !== id));
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (<>
    <section className="mb-6 rounded-2xl bg-leaf px-6 py-10 text-white">
      <p className="mb-2 text-sm font-bold uppercase tracking-widest text-sun">Bangladesh's neighborhood marketplace</p>
      <h1 className="max-w-xl text-3xl font-bold md:text-5xl">Everything you need, delivered to your door.</h1>
    </section>
    <div className="mb-4 grid gap-2 md:grid-cols-[1fr_180px_180px]">
      <input className="input" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">All categories</option>{CATS.map((category) => <option key={category}>{category}</option>)}
      </select>
      <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="latest">Latest</option>
        <option value="popular">Popular</option>
        <option value="price-asc">Price: Low to high</option>
        <option value="price-desc">Price: High to low</option>
      </select>
    </div>
    {msg && <p role="status" className="my-3 rounded border border-green-200 bg-green-50 px-3 py-2 text-leaf">{msg}</p>}
    {loading && <div className="py-10 text-center text-slate-500">Loading products...</div>}
    {list?.length === 0 && <p>No products found. Try another search.</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {list?.map((p) => (<article key={p._id} className="box flex flex-col">
        <div className="relative">
          {p.image ? <img src={p.image} alt={p.title} className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-slate-100" />}
          <button aria-label="Toggle wishlist" onClick={() => toggleWishlist(p._id)}
            className="absolute right-2 top-2 rounded-full bg-white px-3 py-1 shadow">
            {wishlisted.includes(p._id) ? '♥' : '♡'}
          </button>
        </div>
        <h2 className="mt-3 font-semibold"><Link className="hover:underline" href={`/products/?id=${p._id}`}>{p.title}</Link></h2>
        <p className="text-sm text-slate-500">{p.seller?.name}</p>
        <p className="mb-2 text-xl font-bold text-leaf">৳{p.price}</p>
        <button className="btn mt-auto" disabled={!p.stock} onClick={() => add(p)}>{p.stock ? 'Add to cart' : 'Sold out'}</button>
      </article>))}
    </div>
  </>);
}
