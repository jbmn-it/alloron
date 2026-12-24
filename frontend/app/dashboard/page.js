'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

const orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export default function Dashboard() {
  const [role, setRole] = useState('');
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const load = async (currentRole) => {
    setLoading(true);
    try {
      if (currentRole === 'admin') {
        const [dashboard, store] = await Promise.all([api('/admin/dashboard'), api('/admin/settings')]);
        setData(dashboard);
        setSettings(store);
      } else if (currentRole === 'seller') {
        setData(await api('/seller/dashboard'));
      } else {
        setData({ customer: true });
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const currentRole = localStorage.getItem('role');
    setRole(currentRole || '');
    if (!localStorage.getItem('token')) {
      setLoading(false);
      setMessage('Please log in.');
      return;
    }
    load(currentRole);
  }, []);

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 4 * 1024 * 1024) {
      setMessage('Choose an image smaller than 4 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const saveProduct = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    const form = new FormData(event.target);
    const body = Object.fromEntries(form);
    body.price = Number(body.price);
    body.stock = Number(body.stock);
    body.image = imagePreview || body.image || '';
    try {
      if (editing) {
        await api('/products/' + editing._id, 'PUT', body);
        setMessage('Product updated.');
      } else {
        await api('/products', 'POST', body);
        setMessage('Product added.');
      }
      setEditing(null);
      setImagePreview('');
      event.target.reset();
      load(role);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const deleteProduct = async (product) => {
    if (!confirm(`Delete ${product.title}?`)) return;
    try {
      await api('/products/' + product._id, 'DELETE');
      setMessage('Product deleted.');
      load(role);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const updateOrderStatus = async (order, status) => {
    try {
      await api(`/admin/orders/${order._id}/status`, 'PATCH', { status });
      setMessage(`Order ${order.orderId} updated to ${status}.`);
      load(role);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.target));
    form.categories = String(form.categories).split(',').map((category) => category.trim()).filter(Boolean);
    try {
      setSettings(await api('/admin/settings', 'PATCH', form));
      setMessage('Store settings saved.');
    } catch (error) {
      setMessage(error.message);
    }
  };

  if (role === 'customer' && data?.customer) {
    return <section className="box text-center"><p>Customer account</p><a className="btn mt-3 inline-block" href="/orders">Go to My Orders</a></section>;
  }
  if (loading) return <p className="py-10 text-center text-slate-500">Loading dashboard...</p>;
  if (!role) return <section className="box text-center"><p>Please log in to open the dashboard.</p><a className="btn mt-3 inline-block" href="/login">Log in</a></section>;

  if (role === 'admin') {
    const metrics = data?.metrics || {};
    return (
      <div className="space-y-5">
        <h1 className="text-3xl font-bold text-leaf">Admin dashboard</h1>
        {message && <p role="status" className="rounded bg-blue-50 p-3 text-leaf">{message}</p>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Total sales', `৳${metrics.totalSales || 0}`],
            ['Total orders', metrics.totalOrders || 0],
            ['Pending', metrics.pending || 0],
            ['Confirmed', metrics.confirmed || 0],
            ['Delivered', metrics.delivered || 0],
            ['Cancelled', metrics.cancelled || 0],
            ['Customers', metrics.totalCustomers || 0],
            ['Products', metrics.totalProducts || 0],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border bg-white p-4">
              <p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>

        <section className="box">
          <h2 className="text-xl font-bold">Store settings</h2>
          {settings && (
            <form onSubmit={saveSettings} className="mt-3 grid gap-3 md:grid-cols-3">
              <label>Delivery charge
                <input name="deliveryCharge" type="number" min="0" className="input" defaultValue={settings.deliveryCharge} />
              </label>
              <label>Discount (%)
                <input name="discountPercent" type="number" min="0" max="100" className="input" defaultValue={settings.discountPercent} />
              </label>
              <label>Categories
                <input name="categories" className="input" defaultValue={(settings.categories || []).join(', ')} />
              </label>
              <button className="btn md:col-span-3">Save settings</button>
            </form>
          )}
        </section>

        <section className="box">
          <h2 className="text-xl font-bold">{editing ? 'Edit product' : 'Add product'}</h2>
          <form onSubmit={saveProduct} className="mt-3 grid gap-3 md:grid-cols-3">
            <input name="title" className="input" placeholder="Product name" defaultValue={editing?.title || ''} required />
            <input name="category" className="input" placeholder="Category" defaultValue={editing?.category || ''} required />
            <input name="price" type="number" min="1" className="input" placeholder="Price" defaultValue={editing?.price || ''} required />
            <input name="stock" type="number" min="0" className="input" placeholder="Stock" defaultValue={editing?.stock || ''} required />
            <input name="image" type="url" className="input" placeholder="Image URL" defaultValue={editing?.image || ''} />
            <input type="file" accept="image/*" className="input" onChange={handleImage} />
            <textarea name="description" className="input md:col-span-3" placeholder="Product description" defaultValue={editing?.description || ''} />
            {imagePreview && <img src={imagePreview} alt="Preview" className="h-24 w-24 rounded object-cover" />}
            <button className="btn">{editing ? 'Save changes' : 'Add product'}</button>
            {editing && <button type="button" className="rounded border px-4 py-2" onClick={() => { setEditing(null); setImagePreview(''); }}>Cancel edit</button>}
          </form>
        </section>

        <section className="box">
          <h2 className="text-xl font-bold">Products</h2>
          <div className="mt-3 space-y-2">
            {(data?.products || []).map((product) => (
              <div key={product._id} className="flex flex-wrap items-center gap-3 border-b py-3">
                {product.image
                  ? <img src={product.image} alt={product.title} className="h-16 w-16 rounded object-cover" />
                  : <div className="h-16 w-16 rounded bg-slate-100" />}
                <div className="mr-auto"><b>{product.title}</b><p className="text-sm text-slate-500">{product.category} · ৳{product.price} · Stock {product.stock}</p></div>
                <button className="rounded border px-3 py-2" onClick={() => { setEditing(product); setImagePreview(product.image || ''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                <button className="rounded border border-red-300 px-3 py-2 text-red-700" onClick={() => deleteProduct(product)}>Delete</button>
              </div>
            ))}
          </div>
        </section>

        <section className="box">
          <h2 className="text-xl font-bold">Orders</h2>
          <div className="mt-3 space-y-3">
            {(data?.orders || []).map((order) => (
              <article key={order._id} className="rounded border p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="mr-auto">
                    <b>{order.orderId}</b>
                    <p className="text-sm text-slate-500">{order.fullName} · {order.phone} · ৳{order.total}</p>
                  </div>
                  <select className="input !w-40" value={order.status}
                    onChange={(event) => updateOrderStatus(order, event.target.value)}>
                    {orderStatuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </div>
                <p className="mt-2 text-sm">{order.address}, {order.area}, {order.district}</p>
                <p className="mt-1 text-sm">{order.items.map((item) => `${item.title} × ${item.qty}`).join(', ')}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-leaf">Seller dashboard</h1>
      {message && <p role="status" className="rounded bg-blue-50 p-3 text-leaf">{message}</p>}
      <h2 className="text-xl font-bold">Paid/delivered sales: ৳{data?.sales || 0}</h2>
      <section className="box">
        <h2 className="text-xl font-bold">{editing ? 'Edit product' : 'Add product'}</h2>
        <form onSubmit={saveProduct} className="mt-3 grid gap-3 md:grid-cols-3">
          <input name="title" className="input" placeholder="Product name" defaultValue={editing?.title || ''} required />
          <select name="category" className="input" defaultValue={editing?.category || 'Electronics'}>
            {(settings?.categories || ['Electronics', 'Fashion', 'Grocery', 'Home', 'Beauty']).map((category) => <option key={category}>{category}</option>)}
          </select>
          <input name="price" type="number" min="1" className="input" placeholder="Price" defaultValue={editing?.price || ''} required />
          <input name="stock" type="number" min="0" className="input" placeholder="Stock" defaultValue={editing?.stock || ''} required />
          <input name="image" type="url" className="input" placeholder="Image URL" defaultValue={editing?.image || ''} />
          <input type="file" accept="image/*" className="input" onChange={handleImage} />
          <textarea name="description" className="input md:col-span-3" placeholder="Product description" defaultValue={editing?.description || ''} />
          {imagePreview && <img src={imagePreview} alt="Preview" className="h-24 w-24 rounded object-cover" />}
          <button className="btn">{editing ? 'Save changes' : 'Add product'}</button>
        </form>
      </section>
      <section className="box">
        <h2 className="text-xl font-bold">Products</h2>
        {(data?.products || []).map((product) => (
          <div key={product._id} className="flex items-center gap-3 border-b py-3">
            {product.image && <img src={product.image} alt={product.title} className="h-16 w-16 rounded object-cover" />}
            <div className="mr-auto"><b>{product.title}</b><p className="text-sm text-slate-500">৳{product.price} · Stock {product.stock}</p></div>
            <button className="rounded border px-3 py-2" onClick={() => { setEditing(product); setImagePreview(product.image || ''); }}>Edit</button>
            <button className="rounded border border-red-300 px-3 py-2 text-red-700" onClick={() => deleteProduct(product)}>Delete</button>
          </div>
        ))}
      </section>
      <section className="box">
        <h2 className="text-xl font-bold">Orders</h2>
        {(data?.orders || []).map((order) => (
          <div key={order._id} className="border-b py-3">
            <p><b>{order.orderId || order._id}</b> · {order.fullName} · {order.phone} · {order.status}</p>
            {order.items.map((item) => (
              <div key={item._id} className="mt-2 flex items-center gap-3">
                {item.image && <img src={item.image} alt={item.title} className="h-14 w-14 rounded object-cover" />}
                <span className="mr-auto">{item.title} × {item.qty}</span>
                <select className="input !w-36" value={item.status}
                  disabled={!['paid', 'cod'].includes(order.status) && !['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(order.status)}
                  onChange={(event) => api(`/seller/orders/${order._id}/${item._id}`, 'PATCH', { status: event.target.value }).then(() => load(role)).catch((error) => setMessage(error.message))}>
                  {orderStatuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
