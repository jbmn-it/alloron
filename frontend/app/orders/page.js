'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
export default function Orders() {
  const [list, setList] = useState([]), [msg, setMsg] = useState('');
  useEffect(() => { api('/orders/mine').then(setList).catch((e) => setMsg(e.message)); }, []);
  return (<div className="space-y-3"><p>{msg}</p>
    {list.map((o) => (<div key={o._id} className="box">
      <b>৳{o.total}, {o.payment.method === 'cod' ? 'Cash on Delivery' : o.payment.method}, payment {o.payment.status}</b>
      {o.items.map((i) => <p key={i._id}>{i.title} × {i.qty}: {i.status}</p>)}
    </div>))}
  </div>);
}
