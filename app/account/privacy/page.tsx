"use client";

import { LogoutConfirmButton } from "@/components/account/logout-confirmation";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

const reasons = [
  "I don't want to use POKHAR’S anymore",
  "I'm using a different account",
  "I'm worried about my privacy",
  "You are sending me too many emails/notifications",
  "This app is not working properly",
  "Other",
];

export default function AccountPrivacyPage() {
  const { user, loading, signOut } = useAuth();
  const [showFullPolicy, setShowFullPolicy] = useState(false);
  const [step, setStep] = useState<"privacy" | "reason" | "feedback" | "done">("privacy");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState("");

  async function submitDeletion() {
    if (!user || !reason || busy) return;
    setBusy(true);
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason, feedback }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your account could not be deleted. Please try again.");
      setStep("done");
      await signOut();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your account could not be deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty">Loading your account…</div></main>;
  if (!user && step !== "done") return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty"><h2>Sign in to view account privacy.</h2><Link href="/account">Back to account</Link></div></main>;

  return (
    <main className="site-shell customer-account-page">
      <div className="announcement"><span>Made in Bihar</span><b>✳</b><span>Your POKHAR’S account</span><b>✳</b><span>Snack happy</span></div>
      <header className="site-header customer-account-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home"><span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span></Link>
        <nav className="customer-account-nav"><Link href="/account">My account</Link><Link href="/">Back to shop ↗</Link></nav>
      </header>
      {showDeleteConfirm && step === "feedback" && (
        <div className="customer-delete-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setShowDeleteConfirm(false); }}>
          <section className="customer-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="customer-delete-modal-title" aria-describedby="customer-delete-modal-description">
            <span className="customer-delete-modal-icon" aria-hidden="true">!</span>
            <h2 id="customer-delete-modal-title">Are you sure you want to delete your account?</h2>
            <p id="customer-delete-modal-description">This action is permanent and cannot be undone. Your POKHAR’S account and associated personal information will be deleted. Some order records may be retained without personal details where legally required.</p>
            <p className="customer-delete-modal-emphasis">Your account will be deleted only after you confirm below.</p>
            <div className="customer-delete-modal-actions">
              <button type="button" className="customer-delete-modal-cancel" disabled={busy} onClick={() => setShowDeleteConfirm(false)}>Cancel</button>
              <button type="button" className="customer-delete-modal-proceed" disabled={busy} onClick={() => { setShowDeleteConfirm(false); void submitDeletion(); }}>{busy ? "Deleting…" : "Yes, delete my account"}</button>
            </div>
          </section>
        </div>
      )}
      <style jsx global>{`
        .customer-delete-modal-backdrop { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; padding: 20px; background: rgba(35, 20, 15, .58); backdrop-filter: blur(3px); }
        .customer-delete-modal { width: min(100%, 480px); padding: 30px; border: 1px solid #ead8c0; border-radius: 18px; background: #fffaf0; color: #38211d; box-shadow: 0 22px 70px rgba(25, 13, 9, .28); text-align: center; }
        .customer-delete-modal-icon { display: grid; place-items: center; width: 48px; height: 48px; margin: 0 auto 16px; border-radius: 50%; background: #fff0d7; color: #86191f; border: 1px solid #edc99b; font-size: 28px; font-weight: 800; }
        .customer-delete-modal h2 { margin: 0 0 12px; font-size: 22px; line-height: 1.25; }
        .customer-delete-modal p { margin: 0 auto 12px; color: #66564b; font-size: 14px; line-height: 1.6; }
        .customer-delete-modal .customer-delete-modal-emphasis { color: #86191f; font-weight: 700; }
        .customer-delete-modal-actions { display: flex; justify-content: center; gap: 12px; margin-top: 24px; }
        .customer-delete-modal-actions button { min-height: 44px; padding: 0 18px; border-radius: 9px; font: inherit; font-weight: 700; cursor: pointer; }
        .customer-delete-modal-cancel { border: 1px solid #d8c8b5; background: #fff; color: #4c3b32; }
        .customer-delete-modal-proceed { border: 1px solid #86191f; background: #86191f; color: white; }
        .customer-delete-confirm { background: #86191f !important; border-color: #86191f !important; color: #fff8ed !important; }
        .customer-delete-confirm:hover:not(:disabled), .customer-delete-modal-proceed:hover:not(:disabled) { background: #6f1218 !important; border-color: #6f1218 !important; }

        .customer-delete-modal-actions button:disabled { opacity: .6; cursor: wait; }
        @media (max-width: 480px) { .customer-delete-modal { padding: 24px 18px; } .customer-delete-modal-actions { flex-direction: column-reverse; } .customer-delete-modal-actions button { width: 100%; } }
      `}</style>
      <section className="customer-account-content customer-account-dashboard">
        <div className="customer-account-layout">
          <aside className="customer-account-sidebar">
            <div className="customer-sidebar-identity"><span className="customer-sidebar-avatar">{(user?.displayName || user?.email || "P").slice(0,1).toUpperCase()}</span><strong>{user?.displayName || "POKHAR’S customer"}</strong><small>{user?.email || "Account status"}</small></div>
            <nav className="customer-sidebar-nav">
              <Link href="/account/profile" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><circle cx="12" cy="12" r="9"/></svg></span><span>My Profile</span></Link>
              <Link href="/account/addresses" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg></span><span>My addresses</span></Link>
              <Link href="/account" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><span>My orders</span></Link>
              <Link href="/account/coupons" className="customer-sidebar-link"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M10.5 9h6M10.5 12h6"/></svg></span><span>Coupon</span></Link>
              <Link href="/account/privacy" className="customer-sidebar-link is-active" aria-current="page"><span className="customer-sidebar-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span><span>Account privacy</span></Link>
              {user && <LogoutConfirmButton onConfirm={signOut} />}
            </nav>
          </aside>
          <section className="customer-privacy-panel">
            {step === "privacy" && <>
              <h1>Account privacy and policy</h1>
              <p className="customer-privacy-intro">POKHAR’S is committed to protecting the privacy and security of your personal information. Your privacy is important to us and maintaining your trust is paramount.</p>
              {showFullPolicy && <div className="customer-privacy-expanded"><p>We use your account information to manage orders, saved addresses and customer support.</p><p>You can review or update saved delivery addresses from <Link href="/account/addresses">My addresses</Link>.</p><p>For privacy questions, contact <a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a>.</p></div>}
              <button type="button" className="customer-privacy-readmore" aria-expanded={showFullPolicy} onClick={() => setShowFullPolicy((value) => !value)}>{showFullPolicy ? "Read less" : "Read more"} <span>{showFullPolicy ? "⌃" : "⌄"}</span></button>
              <button type="button" className="customer-privacy-delete" onClick={() => setStep("reason")}><span className="customer-privacy-trash" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg></span><span className="customer-privacy-delete-copy"><strong>Request to delete account</strong><small>Request for closure of your account</small></span><span className="customer-privacy-chevron">›</span></button>
            </>}
            {step === "reason" && <div className="customer-delete-flow"><button className="customer-delete-back" onClick={() => setStep("privacy")} type="button">‹ Back</button><h1>Delete my account</h1><p className="customer-delete-subtitle">Why would you like to delete your account?</p><div className="customer-delete-reasons">{reasons.map((item) => <button type="button" key={item} onClick={() => { setReason(item); setStep("feedback"); setError(""); }}><span>{item}</span><b>›</b></button>)}</div></div>}
            {step === "feedback" && <div className="customer-delete-flow"><button className="customer-delete-back" onClick={() => setStep("reason")} type="button">‹ Back</button><h1>{reason}</h1><p className="customer-delete-subtitle">Do you have any feedback for us? We would love to hear from you! (optional)</p><textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} maxLength={1000} placeholder="Please share your feedback (Optional)" aria-label="Optional feedback" /><button className="customer-delete-confirm" type="button" disabled={busy} onClick={() => setShowDeleteConfirm(true)}>{busy ? "Deleting account…" : "Delete my account"}</button><p className="customer-delete-warning">Note*: Your POKHAR’S account and associated personal account information will be permanently deleted. Order records required for legal and accounting purposes may be retained with personal details removed. This action cannot be undone.</p>{error && <p className="customer-delete-error" role="alert">{error}</p>}</div>}
            {step === "done" && <div className="customer-delete-done"><span aria-hidden="true">✓</span><h1>Account deleted</h1><p>Your POKHAR’S account deletion request has been completed. Thank you for sharing your feedback.</p><Link href="/">Back to POKHAR’S</Link></div>}
          </section>
        </div>
      </section>
    </main>
  );
}
