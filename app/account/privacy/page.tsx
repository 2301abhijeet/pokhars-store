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
              <Link href="/account/addresses" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg></span><span>My addresses</span></Link>
              <Link href="/account" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><span>My orders</span></Link>
              <Link href="/account/coupons" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M10.5 9h6M10.5 12h6"/></svg></span><span>Coupon</span></Link>
              <Link href="/account/privacy" className="customer-sidebar-link is-active" aria-current="page"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span><span>Account privacy</span></Link>
              <button type="button" className="customer-sidebar-link customer-sidebar-logout" onClick={() => void signOut()}><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg></span><span>Logout</span></button>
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
