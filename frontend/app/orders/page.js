'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
export default function Orders() {
  const [list, setList] = useState([]), [msg, setMsg] = useState('');
  useEffect(() => { api('/orders/mine').then(setList).catch((e) => setMsg(e.message)); }, []);
  return (<div className="space-y-3"><p>{msg}</p>
    {list.map((o) => (<div key={o._id} className="box">
      <b>৳{o.total}, {o.payment.method === 'cod' ? 'Cash on Delivery' : o.payment.method}, payment {o.payment.status}</b>
      {o.items.map((i) => (<div key={i._id} className="flex gap-3 border-b py-3">
        {i.image && <img src={i.image} alt={i.title} className="h-20 w-20 rounded object-cover" />}
        <div>
          <p className="font-semibold">{i.title} × {i.qty}</p>
          {i.category && <p className="text-sm text-slate-500">{i.category}</p>}
          {i.description && <p className="text-sm">{i.description}</p>}
          <p>৳{i.price} each · Subtotal ৳{i.price * i.qty}</p>
          <p>Delivery status: {i.status}</p>
        </div>
      </div>))}
    </div>))}
  </div>);
}
