"use client";

import { useEffect, useState } from "react";

type LogoutConfirmButtonProps = {
  onConfirm: () => Promise<void> | void;
  className?: string;
};

export function LogoutConfirmButton({ onConfirm, className = "customer-sidebar-link customer-sidebar-logout" }: LogoutConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy]);

  async function confirmLogout() {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <span className="customer-sidebar-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
        </span>
        <span>Logout</span>
      </button>

      {open && (
        <div className="pokhars-logout-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
          <section className="pokhars-logout-dialog" role="dialog" aria-modal="true" aria-labelledby="pokhars-logout-title" aria-describedby="pokhars-logout-description">
            <div className="pokhars-logout-warning" aria-hidden="true">!</div>
            <h2 id="pokhars-logout-title">Are you sure you want to log out?</h2>
            <p id="pokhars-logout-description">You will be signed out of your POKHAR’S account on this device. You can sign in again anytime.</p>
            <div className="pokhars-logout-actions">
              <button type="button" className="pokhars-logout-cancel" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
              <button type="button" className="pokhars-logout-confirm" disabled={busy} onClick={() => void confirmLogout()}>{busy ? "Signing out…" : "Yes, log out"}</button>
            </div>
          </section>
          <style jsx>{`
            .pokhars-logout-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(48,30,25,.55);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
            .pokhars-logout-dialog{width:min(100%,512px);padding:32px 34px;border:1px solid rgba(93,57,43,.12);border-radius:20px;background:#fffaf0;box-shadow:0 24px 80px rgba(35,20,15,.24);text-align:center;color:#3d241f}
            .pokhars-logout-warning{width:52px;height:52px;margin:0 auto 18px;display:grid;place-items:center;border:1px solid #e9d4a8;border-radius:50%;background:#fff1d6;color:#8a1f25;font-size:28px;font-weight:800}
            .pokhars-logout-dialog h2{margin:0 auto 14px;max-width:420px;font-size:23px;line-height:1.3;font-weight:800}
            .pokhars-logout-dialog p{margin:0 auto 24px;max-width:430px;color:#6f6257;font-size:15px;line-height:1.65}
            .pokhars-logout-actions{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}
            .pokhars-logout-actions button{min-height:46px;padding:0 20px;border-radius:10px;font:700 14px inherit;cursor:pointer}
            .pokhars-logout-cancel{border:1px solid #ddd2c2;background:#fff;color:#493b34}
            .pokhars-logout-confirm{border:1px solid #8f1e26;background:#8f1e26;color:#fff}
            .pokhars-logout-actions button:disabled{opacity:.65;cursor:wait}
            @media(max-width:480px){.pokhars-logout-dialog{padding:28px 20px}.pokhars-logout-dialog h2{font-size:20px}.pokhars-logout-dialog p{font-size:14px}}
          `}</style>
        </div>
      )}
    </>
  );
}
