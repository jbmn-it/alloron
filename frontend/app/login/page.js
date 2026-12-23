'use client';
import { useState } from 'react';
import { api } from '../../lib/api';
export default function Login() {
  const [isNew, setNew] = useState(false), [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      const d = await api('/auth/' + (isNew ? 'register' : 'login'), 'POST', Object.fromEntries(new FormData(e.target)));
      localStorage.setItem('token', d.token); localStorage.setItem('role', d.user.role); location.href = '/';
    } catch (x) { setMsg(x.message); }
  };
  return (<form onSubmit={submit} className="box mx-auto max-w-sm space-y-3">
    {isNew && <><input name="name" className="input" placeholder="Name or shop name" required />
      <select name="role" className="input"><option value="customer">I want to buy</option><option value="seller">I want to sell</option></select></>}
    <input name="email" type="email" className="input" placeholder="Email" required />
    <input name="password" type="password" className="input" placeholder="Password (8+ characters)" required />
    <button className="btn w-full">{isNew ? 'Create account' : 'Log in'}</button>
    <button type="button" className="underline" onClick={() => setNew(!isNew)}>{isNew ? 'I have an account' : 'Create a new account'}</button>
    <p role="alert">{msg}</p>
    <button type="button" className="underline" onClick={() => { localStorage.clear(); location.href = '/'; }}>Log out</button>
  </form>);
}
