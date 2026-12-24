'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getCart, saveCart } from '../../lib/api';

export default function ProductDetails() {
  const [id, setId] = useState('');
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    setId(new URLSearchParams(window.location.search).get('id') || '');
  }, []);

  useEffect(() => {
    if (id) api('/products/' + id).then(setData).catch((error) => setMessage(error.message));
  }, [id]);

  const add = (product) => {
    const cart = getCart();
    const found = cart.find((item) => item.id === product._id);
    if (found) found.qty = Math.min(found.qty + 1, product.stock);
    else cart.push({
      id: product._id,
      title: product.title,
      description: product.description,
      category: product.category,
      image: product.image,
      price: product.price,
      qty: 1,
    });
    saveCart(cart);
    setMessage('Added to cart.');
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!localStorage.getItem('token')) {
      location.href = '/login';
      return;
    }
    try {
      const reviews = await api(`/products/${id}/reviews`, 'POST', { rating, comment });
      setData((old) => ({ ...old, product: { ...old.product, reviews } }));
      setComment('');
      setMessage('Review submitted.');
    } catch (error) {
      setMessage(error.message);
    }
  };

  if (!data) return <p className="py-10 text-center">{message || 'Loading product...'}</p>;
  const product = data.product;
  const average = product.reviews?.length
    ? (product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length).toFixed(1)
    : 'No ratings';

  return (
    <div className="space-y-6">
      {message && <p role="status" className="rounded bg-blue-50 p-3 text-leaf">{message}</p>}
      <section className="grid gap-6 md:grid-cols-2">
        {product.image
          ? <img src={product.image} alt={product.title} className="aspect-square w-full rounded-xl object-cover" />
          : <div className="aspect-square rounded-xl bg-slate-100" />}
        <div>
          <p className="text-sm uppercase text-slate-500">{product.category}</p>
          <h1 className="mt-1 text-3xl font-bold">{product.title}</h1>
          <p className="mt-2 text-leaf">★ {average}</p>
          <p className="mt-4 text-3xl font-bold text-leaf">৳{product.price}</p>
          <p className="mt-3 text-slate-600">{product.description || 'No description available.'}</p>
          <p className="mt-3 text-sm">In stock: {product.stock}</p>
          <button className="btn mt-5" disabled={!product.stock} onClick={() => add(product)}>
            {product.stock ? 'Add to cart' : 'Sold out'}
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="box">
          <h2 className="text-xl font-bold">Write a review</h2>
          <form onSubmit={submitReview} className="mt-3 space-y-2">
            <select className="input" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}
            </select>
            <textarea className="input" value={comment} onChange={(event) => setComment(event.target.value)}
              placeholder="Share your experience" maxLength={1000} />
            <button className="btn">Submit review</button>
          </form>
        </div>
        <div className="box">
          <h2 className="text-xl font-bold">Customer reviews</h2>
          {!product.reviews?.length && <p className="mt-2 text-slate-500">No reviews yet.</p>}
          {product.reviews?.map((review, index) => (
            <div key={index} className="border-b py-2">
              <p className="font-semibold">{review.name} · {'★'.repeat(review.rating)}</p>
              {review.comment && <p className="text-sm">{review.comment}</p>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">Related products</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {data.related.map((item) => (
            <Link key={item._id} href={`/products/?id=${item._id}`} className="box">
              {item.image
                ? <img src={item.image} alt={item.title} className="aspect-square w-full rounded object-cover" />
                : <div className="aspect-square rounded bg-slate-100" />}
              <p className="mt-2 font-semibold">{item.title}</p>
              <p className="font-bold text-leaf">৳{item.price}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
