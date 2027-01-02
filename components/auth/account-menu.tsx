"use client";
import { useEffect, useRef } from "react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

export function AccountMenu() {
  const { user, loading, configured, error, signInWithGoogle, signOut } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const accountControlRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  function handleOutsideClick(event: PointerEvent) {
    if (
      accountControlRef.current &&
      !accountControlRef.current.contains(event.target as Node)
    ) {
      setOpen(false);
    }
  }

  function handleEscape(event: KeyboardEvent) {
    if (event.key === "Escape") {
      setOpen(false);
    }
  }

  document.addEventListener("pointerdown", handleOutsideClick);
  document.addEventListener("keydown", handleEscape);

  return () => {
    document.removeEventListener("pointerdown", handleOutsideClick);
    document.removeEventListener("keydown", handleEscape);
  };
}, []);
  const [working, setWorking] = useState(false);

  async function handleGoogleSignIn() {
    setWorking(true);
    try {
      await signInWithGoogle();
    } catch {
      // Auth provider displays a helpful error in this panel.
    } finally {
      setWorking(false);
    }
  }

  async function handleSignOut() {
    setWorking(true);
    try {
      await signOut();
      setOpen(false);
      router.push("/");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="account-control" ref={accountControlRef}>
      {user ? (
        <button
          className="account-trigger"
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((value) => !value)}
          style={{ "--content": "'MY ACCOUNT'" } as React.CSSProperties}
        >
          <span className="account-trigger-dot" />
          <span className="account-trigger-label">MY ACCOUNT</span>
          <span className="account-trigger-left" />
          <span className="account-trigger-right" />
        </button>
      ) : (
        <Link className="account-trigger" href="/sign-in" aria-label="Sign in or create a POKHAR’S account">
          <span className="account-trigger-dot" />
          <span className="account-trigger-label">SIGN IN</span>
          <span className="account-trigger-left" />
          <span className="account-trigger-right" />
        </Link>
      )}

      {open && (
        <section className="account-popover" role="dialog" aria-label="Customer account">
          <h2 className="account-popover-title">
            {user ? `Hello, ${(user.displayName?.split(" ")[0] || "there").toLowerCase().replace(/^./, (letter) => letter.toUpperCase())}!` : "Your POKHAR'S account"}
          </h2>

          {!configured ? (
            <p className="account-popover-copy">
              Firebase is not connected yet. Sign-in will activate once the Firebase project
              and Web App configuration are added.
            </p>
          ) : loading ? (
            <p className="account-popover-copy">Checking your account…</p>
          ) : user ? (
            <>
              <p className="account-email">{user.email ?? "Signed in with Google"}</p>
              <p className="account-popover-copy">
                Your customer profile is connected. Manage your delivery details below.
              </p>
              <Link className="account-action account-orders-link" href="/account" onClick={() => setOpen(false)}>
                Account & order history
              </Link>
              <Link className="account-action account-address-link" href="/account/addresses" onClick={() => setOpen(false)}>
                Manage delivery addresses
              </Link>
              <button className="account-action" type="button" disabled={working} onClick={handleSignOut}>
                {working ? "Please wait…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <p className="account-popover-copy">
                Continue to Google securely. A Google sign-in window will open.
              </p>
              <button className="account-action" type="button" disabled={working} onClick={handleGoogleSignIn}>
                {working ? "Opening Google…" : "Continue with Google"}
              </button>
              <Link className="account-action account-address-link" href="/sign-in" onClick={() => setOpen(false)}>
                Open sign in / create account
              </Link>
            </>
          )}

          {error && <p className="account-error" role="alert">{error}</p>}
        </section>
      )}
    </div>
  );
}
