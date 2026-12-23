import './globals.css';
import Link from 'next/link';
export const metadata = { title: 'alloron' };
export default function Layout({ children }) {
  return (<html lang="en"><body>
    <header className="bg-leaf text-white">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 p-4">
        <Link href="/" className="mr-auto text-3xl font-bold text-sun">alloron</Link>
        <Link href="/checkout">Cart</Link><Link href="/orders">My orders</Link>
        <Link href="/dashboard">Dashboard</Link><Link href="/login">Account</Link>
      </nav>
    </header>
    <main className="mx-auto max-w-5xl p-4">{children}</main>
  </body></html>);
}
