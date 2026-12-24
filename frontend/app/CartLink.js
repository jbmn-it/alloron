'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getCart } from '../lib/api';
export default function CartLink() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const count = () => setN(getCart().reduce((s, i) => s + i.qty, 0));
    count();
    const t = setInterval(count, 500);
    return () => clearInterval(t);
  }, []);
  return <Link href="/checkout">Cart{n > 0 && <span className="ml-1 rounded-full bg-sun px-2 text-sm font-bold text-leaf">{n}</span>}</Link>;
}
