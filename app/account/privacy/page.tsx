"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

export default function AccountPrivacyPage() {
  const { user, loading, signOut } = useAuth();
  const [showFullPolicy, setShowFullPolicy] = useState(false);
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
              <button type="button" className="customer-sidebar-link customer-sidebar-logout" onClick={() => void signOut()}><span>↪</span><span>Logout</span></button>
            </nav>
          </aside>
          <section className="customer-privacy-panel">
            <h1>Account privacy and policy</h1>
            <p className="customer-privacy-intro">POKHAR’S is committed to protecting the privacy and security of your personal information. Your privacy is important to us and maintaining your trust is paramount.</p>
            {showFullPolicy && <div className="customer-privacy-expanded"><p>We use your account information to manage orders, saved addresses and customer support.</p><p>You can review or update saved delivery addresses from <Link href="/account/addresses">My addresses</Link>.</p><p>For privacy questions, contact <a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a>.</p></div>}
            <button type="button" className="customer-privacy-readmore" aria-expanded={showFullPolicy} onClick={() => setShowFullPolicy((value) => !value)}>{showFullPolicy ? "Read less" : "Read more"} <span>{showFullPolicy ? "⌃" : "⌄"}</span></button>
            <a className="customer-privacy-delete" href="mailto:officialpokhars@gmail.com?subject=Account%20deletion%20request"><span className="customer-privacy-trash">♲</span><span className="customer-privacy-delete-copy"><strong>Request to delete account</strong><small>Request for closure of your account</small></span><span className="customer-privacy-chevron">›</span></a>
          </section>
        </div>
      </section>
    </main>
  );
}
