import './globals.css';
import Link from 'next/link';
import CartLink from './CartLink';
export const metadata = { title: 'alloron' };
export default function Layout({ children }) {
  return (<html lang="en"><body>
    <header className="bg-leaf text-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-4 md:gap-5">
        <Link href="/" className="mr-auto text-3xl font-bold text-sun">alloron</Link>
        <CartLink />
        <Link href="/orders" className="hidden sm:inline">My orders</Link>
        <Link href="/dashboard" className="hidden sm:inline">Dashboard</Link>
        <Link href="/login" className="rounded border border-white/40 px-3 py-1">Account</Link>
      </nav>
    </header>
    <main className="mx-auto max-w-5xl p-4">{children}</main>
  </body></html>);
}
