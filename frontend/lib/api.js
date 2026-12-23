export async function api(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const res = await fetch(process.env.NEXT_PUBLIC_API + path, {
    method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
export const getCart = () => JSON.parse(localStorage.getItem('cart') || '[]');
export const saveCart = (c) => localStorage.setItem('cart', JSON.stringify(c));
