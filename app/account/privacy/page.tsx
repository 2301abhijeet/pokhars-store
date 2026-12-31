"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";

export default function AccountPrivacyPage() {
  const { user, loading } = useAuth();
  if (loading) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty">Loading your account…</div></main>;
  if (!user) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty"><h2>Sign in to view account privacy.</h2><Link href="/account">Back to account</Link></div></main>;
  return (
    <main className="site-shell customer-account-page">
      <div className="announcement"><span>Made in Bihar</span><b>✳</b><span>Your POKHAR’S account</span><b>✳</b><span>Snack happy</span></div>
      <header className="site-header customer-account-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home"><span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span></Link>
        <nav className="customer-account-nav"><Link href="/account">My account</Link><Link href="/">Back to shop ↗</Link></nav>
      </header>
      <section className="customer-account-content customer-account-dashboard">
        <div className="customer-account-layout">
          <aside className="customer-account-sidebar">
            <div className="customer-sidebar-identity"><span className="customer-sidebar-avatar">{(user.displayName || user.email || "P").slice(0,1).toUpperCase()}</span><strong>{user.displayName || "POKHAR’S customer"}</strong><small>{user.email || "Signed in to POKHAR’S"}</small></div>
            <nav className="customer-sidebar-nav">
              <Link href="/account/addresses" className="customer-sidebar-link"><span>⌂</span><span>My addresses</span></Link>
              <Link href="/account" className="customer-sidebar-link"><span>▤</span><span>My orders</span></Link>
              <Link href="/account/coupons" className="customer-sidebar-link"><span>◇</span><span>Coupon</span></Link>
              <Link href="/account/privacy" className="customer-sidebar-link is-active" aria-current="page"><span>♙</span><span>Account privacy</span></Link>
            </nav>
          </aside>
          <section className="customer-orders-panel">
            <div className="customer-orders-panel-heading"><h1>Account privacy and policy</h1></div>
            <p>POKHAR’S respects your privacy. Your account details, saved delivery addresses and order information are used to provide and manage your shopping experience.</p>
            <p>You can review or update your saved delivery addresses from <Link href="/account/addresses">My addresses</Link>.</p>
            <p>For a privacy or account-deletion request, please contact <a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a>.</p>
          </section>
        </div>
      </section>
    </main>
  );
}
