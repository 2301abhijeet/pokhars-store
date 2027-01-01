"use client";

import { LogoutConfirmButton } from "@/components/account/logout-confirmation";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

type Coupon = { id: string; code: string; imageUrl?: string | null; discountType: "percent" | "fixed"; discountValue: number; minOrderPaise: number; maxDiscountPaise: number | null; usageLimit: number | null; expiresAt: string | null };

const COUPON_ART: Record<string, string> = {
  "20": "/images/Madhubani%2020%20Off%20Coupon%20Ticket%20(1).png",
  "50": "/images/Pokhar%E2%80%99s%E2%84%A2%2050%20Off%20Mithila%20Coupon.png",
};

export default function AccountCouponsPage() {
  const { user, loading, signOut } = useAuth();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState("");
  const [copyError, setCopyError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/coupons", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => { if (active) setCoupons(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setCoupons([]); })
      .finally(() => { if (active) setCouponsLoading(false); });
    return () => { active = false; };
  }, []);

  const copyCoupon = async (code: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const field = document.createElement("textarea");
        field.value = code;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard copy failed");
      }
      setCopiedCode(code);
      setCopyError("");
      window.setTimeout(() => setCopiedCode((current) => current === code ? "" : current), 2200);
    } catch {
      setCopyError("Could not copy automatically. Please allow clipboard access and try again.");
    }
  };

  if (loading) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty">Loading your account…</div></main>;
  if (!user) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty"><h2>Sign in to view your coupons.</h2><Link href="/account">Back to account</Link></div></main>;

  return (
    <main className="site-shell customer-account-page">
      <style jsx global>{`
        .customer-coupons-panel { background:#fff8eb; border-color:#ead9bd; }
        .customer-coupon-art-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:22px; align-items:start; }
        .customer-coupon-art-button { position:relative; display:block; width:100%; min-width:0; padding:0; overflow:hidden; border:0; border-radius:0; background:transparent; cursor:pointer; text-align:left; }
        .customer-coupon-art-image { display:block; width:100%; height:auto; object-fit:contain; transition:transform .2s ease,filter .2s ease; }
        .customer-coupon-art-button:hover .customer-coupon-art-image { transform:translateY(-2px); filter:drop-shadow(0 7px 8px rgba(74,33,28,.13)); }
        .customer-coupon-copy-feedback { position:absolute; left:50%; bottom:12px; transform:translate(-50%,8px); padding:8px 15px; border-radius:999px; background:#4a211c; color:#fff8eb; font:700 12px/1.2 var(--font-body); opacity:0; pointer-events:none; transition:opacity .18s ease,transform .18s ease; white-space:nowrap; box-shadow:0 3px 12px rgba(0,0,0,.18); }
        .customer-coupon-copy-feedback.is-visible { opacity:1; transform:translate(-50%,0); }
        .customer-coupon-fallback { display:flex; min-height:170px; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:18px; border:2px dashed #9a292e; border-radius:12px; background:#fff3df; color:#4a211c; text-align:center; }
        .customer-coupon-fallback strong { font:30px/1.1 var(--font-display); }
        .customer-coupon-fallback small { font:600 12px/1.4 var(--font-body); }
        .customer-coupon-copy-error { margin:12px 0 0; color:#a3292f; font:600 12px/1.5 var(--font-body); }
        @media(max-width:760px) { .customer-coupon-art-grid { grid-template-columns:1fr; gap:15px; } .customer-coupon-copy-feedback { bottom:8px; } }
      `}</style>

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
              <Link href="/account/profile" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><circle cx="12" cy="12" r="9"/></svg></span><span>My Profile</span></Link>
              <Link href="/account/addresses" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg></span><span>My addresses</span></Link>
              <Link href="/account" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><span>My orders</span></Link>
              <Link href="/account/coupons" className="customer-sidebar-link is-active" aria-current="page"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M10.5 9h6M10.5 12h6"/></svg></span><span>Coupon</span></Link>
              <Link href="/account/privacy" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span><span>Account privacy</span></Link>
              <LogoutConfirmButton onConfirm={signOut} />
            </nav>
          </aside>
          <section className="customer-orders-panel customer-coupons-panel">
            <div className="customer-orders-panel-heading"><h1>Coupons</h1></div>
            {couponsLoading ? <div className="customer-account-empty customer-orders-empty"><h2>Loading coupons…</h2></div> : coupons.length === 0 ? <div className="customer-account-empty customer-orders-empty"><span className="customer-account-icon">◇</span><h2>No coupons available</h2><p>Your available POKHAR’S coupons will appear here.</p><Link className="address-primary-button" href="/">Explore flavours ↗</Link></div> : <>
              <div className="customer-coupon-art-grid">
                {coupons.map((coupon) => {
                  const art = coupon.imageUrl || (coupon.discountType === "percent" ? COUPON_ART[String(coupon.discountValue)] : undefined);
                  const copied = copiedCode === coupon.code;
                  return <button type="button" className={`customer-coupon-art-button${copied ? " is-copied" : ""}`} key={coupon.id} onClick={() => void copyCoupon(coupon.code)} aria-label={`Copy coupon code ${coupon.code}`}>
                    {art ? <img className="customer-coupon-art-image" src={art} alt={`POKHAR’S ${coupon.discountValue}% off Mithila coupon. Click to copy code.`} /> : <span className="customer-coupon-fallback"><strong>{coupon.discountType === "percent" ? `${coupon.discountValue}% OFF` : `₹${coupon.discountValue} OFF`}</strong><small>{coupon.code}</small><small>Minimum order ₹{(coupon.minOrderPaise / 100).toFixed(0)}</small></span>}
                    <span className={`customer-coupon-copy-feedback${copied ? " is-visible" : ""}`} role="status">{copied ? "✓ Copied!" : "Click to copy"}</span>
                  </button>;
                })}
              </div>
              {copyError ? <p className="customer-coupon-copy-error" role="alert">{copyError}</p> : null}
            </>}
          </section>
        </div>
      </section>
    </main>
  );
}
