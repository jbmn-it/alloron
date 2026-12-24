'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
export default function Orders() {
  const [list, setList] = useState([]);
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const statusSteps = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

  const load = () => {
    setLoading(true);
    Promise.all([api('/orders/mine'), api('/me')])
      .then(([orders, user]) => { setList(orders); setProfile(user); })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const cancelOrder = async (order) => {
    if (!confirm(`Cancel order ${order.orderId}?`)) return;
    try {
      await api(`/orders/${order._id}/cancel`, 'PATCH', { reason: 'Cancelled by customer' });
      setMessage('Order cancelled.');
      load();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const updates = Object.fromEntries(new FormData(event.target));
    try {
      setProfile(await api('/me', 'PATCH', updates));
      setMessage('Profile updated.');
    } catch (error) {
      setMessage(error.message);
    }
  };

  if (typeof window === 'undefined' || !window.localStorage.getItem('token')) {
    return <section className="box text-center"><p>Please log in to view your orders.</p><a className="btn mt-3 inline-block" href="/login">Log in</a></section>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className="box h-fit space-y-3">
        <h1 className="text-xl font-bold">My profile</h1>
        {profile && (
          <form onSubmit={saveProfile} className="space-y-2">
            <input name="name" className="input" defaultValue={profile.name || ''} placeholder="Full name" required />
            <input name="phone" className="input" defaultValue={profile.phone || ''} placeholder="Phone" />
            <textarea name="address" className="input" defaultValue={profile.address || ''} placeholder="Address" />
            <input name="district" className="input" defaultValue={profile.district || ''} placeholder="District" />
            <input name="area" className="input" defaultValue={profile.area || ''} placeholder="Area" />
            <button className="btn w-full">Save profile</button>
          </form>
        )}
      </aside>
      <section className="space-y-3">
        <h1 className="text-2xl font-bold">My orders</h1>
        {message && <p role="status" className="rounded bg-blue-50 p-3 text-leaf">{message}</p>}
        {loading && <p>Loading orders...</p>}
        {!loading && !list.length && <div className="box text-center"><p>You have no orders yet.</p><a className="btn mt-3 inline-block" href="/">Start shopping</a></div>}
        {list.map((order) => (
          <article key={order._id} className="box">
            <div className="flex flex-wrap items-start gap-3">
              <div className="mr-auto">
                <p className="font-bold">{order.orderId}</p>
                <p className="text-sm text-slate-500">{new Date(order.createdAt).toLocaleString()}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${order.status === 'Cancelled' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-leaf'}`}>{order.status}</span>
              <b>৳{order.total}</b>
            </div>
            {order.status !== 'Cancelled' && (
              <div className="mt-4 grid grid-cols-5 gap-1 text-center text-xs">
                {statusSteps.map((step, index) => {
                  const current = statusSteps.indexOf(order.status);
                  return (
                    <div key={step} className={index <= current ? 'text-leaf' : 'text-slate-400'}>
                      <div className={`mx-auto h-3 w-3 rounded-full ${index <= current ? 'bg-leaf' : 'bg-slate-300'}`} />
                      <p className="mt-1">{step}</p>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-4 space-y-2">
              {order.items.map((item) => (
                <div key={item._id} className="flex gap-3 border-t pt-3">
                  {item.image
                    ? <img src={item.image} alt={item.title} className="h-16 w-16 rounded object-cover" />
                    : <div className="h-16 w-16 rounded bg-slate-100" />}
                  <div>
                    <p className="font-semibold">{item.title} × {item.qty}</p>
                    {item.description && <p className="text-sm">{item.description}</p>}
                    <p className="text-sm">৳{item.price} each · Subtotal ৳{item.price * item.qty}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-sm text-slate-600">
              <p><b>Deliver to:</b> {order.fullName}, {order.phone}</p>
              <p>{order.address}, {order.area}, {order.district}</p>
              <p>Payment: Cash on Delivery · Status: {order.payment.status}</p>
            </div>
            {['Pending', 'Confirmed'].includes(order.status) && (
              <button className="mt-3 rounded border border-red-300 px-3 py-2 text-red-700"
                onClick={() => cancelOrder(order)}>Cancel order</button>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
