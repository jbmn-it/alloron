export async function api(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const base = (process.env.NEXT_PUBLIC_API || '').replace(/\/$/, '');
  const res = await fetch(base + path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
export const getCart = () => {
  try {
    const cart = JSON.parse(localStorage.getItem('cart') || '[]');
    return Array.isArray(cart) ? cart : [];
  } catch (_) {
    return [];
  }
};
export const saveCart = (cart) => localStorage.setItem('cart', JSON.stringify(cart));
