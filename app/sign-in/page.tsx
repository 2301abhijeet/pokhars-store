"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

export default function SignInPage() {
  const { user, loading, configured, error, signInWithGoogle } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [working, setWorking] = useState(false);
  const [localError, setLocalError] = useState("");

  async function continueWithGoogle() {
    if (working || !configured) return;
    setWorking(true);
    setLocalError("");
    try {
      await signInWithGoogle();
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : "Google sign-in could not be completed. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <main className="site-shell auth-screen">
      <header className="auth-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home">
          <span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <Link href="/" className="auth-back-link">Back to shop ↗</Link>
      </header>

      <section className={"auth-card" + (isSignUp ? " is-signup" : "")}>
        <div className="auth-form-side auth-login-side">
          <div className="auth-form-content">
            <span className="auth-eyebrow">WELCOME BACK</span>
            <h1>Sign in</h1>
            <p>Good to see you again. Your favourite crunch is just a step away.</p>
            {loading ? <p className="auth-status">Checking your account…</p> : user ? (
              <div className="auth-success">
                <p>You’re signed in as <strong>{user.email || user.displayName || "a POKHAR’S customer"}</strong>.</p>
                <Link className="auth-google-button" href="/account">GO TO MY ACCOUNT</Link>
              </div>
            ) : (
              <>
                <button className="auth-google-button" type="button" onClick={continueWithGoogle} disabled={!configured || working}>
                  <span className="auth-google-g" aria-hidden="true">G</span>
                  {working ? "CONNECTING TO GOOGLE…" : "CONTINUE WITH GOOGLE"}
                </button>
                {!configured && <p className="auth-error" role="alert">Google sign-in is not configured yet. Please try again later.</p>}
                {(localError || error) && <p className="auth-error" role="alert">{localError || error}</p>}
                <span className="auth-legal">By continuing, you agree to our account and privacy terms.</span>
              </>
            )}
          </div>
        </div>

        <div className="auth-form-side auth-register-side">
          <div className="auth-form-content">
            <span className="auth-eyebrow">NEW TO POKHAR’S?</span>
            <h1>Create account</h1>
            <p>Join the POKHAR’S family and keep your orders and delivery details together.</p>
            {loading ? <p className="auth-status">Checking your account…</p> : user ? (
              <Link className="auth-google-button" href="/account">GO TO MY ACCOUNT</Link>
            ) : (
              <>
                <button className="auth-google-button" type="button" onClick={continueWithGoogle} disabled={!configured || working}>
                  <span className="auth-google-g" aria-hidden="true">G</span>
                  {working ? "CONNECTING TO GOOGLE…" : "SIGN UP WITH GOOGLE"}
                </button>
                {!configured && <p className="auth-error" role="alert">Google sign-in is not configured yet. Please try again later.</p>}
                {(localError || error) && <p className="auth-error" role="alert">{localError || error}</p>}
                <span className="auth-legal">A Google account securely creates your POKHAR’S customer account.</span>
              </>
            )}
          </div>
        </div>

        <div className="auth-toggle-wrap">
          <div className="auth-toggle">
            <div className="auth-toggle-panel auth-toggle-left">
              <span className="auth-toggle-mark">P</span>
              <h2>Already one of us?</h2>
              <p>Sign in and pick up right where you left off.</p>
              <button type="button" className="auth-outline-button" onClick={() => setIsSignUp(false)}>SIGN IN</button>
            </div>
            <div className="auth-toggle-panel auth-toggle-right">
              <span className="auth-toggle-mark">P</span>
              <h2>New here?</h2>
              <p>Make room for a little more crunch in your day.</p>
              <button type="button" className="auth-outline-button" onClick={() => setIsSignUp(true)}>CREATE ACCOUNT</button>
            </div>
          </div>
        </div>

        <div className="auth-mobile-switch">
          <span>{isSignUp ? "Already have an account?" : "New to POKHAR’S?"}</span>
          <button type="button" onClick={() => setIsSignUp((value) => !value)}>{isSignUp ? "Sign in" : "Create account"}</button>
        </div>
      </section>

      <style jsx global>{`
        .auth-screen { min-height: 100vh; padding: 0 5vw 54px; background: #f7f0e6; color: #39221d; }
        .auth-header { width: min(1120px, 100%); min-height: 92px; margin: 0 auto 34px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
        .auth-back-link { color: #6f2925; font-size: 12px; font-weight: 700; text-decoration: none; letter-spacing: .06em; }
        .auth-card { width: min(900px, 100%); min-height: 540px; margin: 0 auto; position: relative; overflow: hidden; border-radius: 26px; background: #fffdf8; box-shadow: 0 18px 55px rgba(63, 37, 25, .14); }
        .auth-form-side { position: absolute; inset: 0 auto 0 0; width: 50%; display: flex; align-items: center; justify-content: center; padding: 48px 42px; background: #fffdf8; transition: transform .6s ease-in-out, opacity .35s ease-in-out; }
        .auth-login-side { z-index: 2; }
        .auth-register-side { left: 0; opacity: 0; z-index: 1; }
        .auth-card.is-signup .auth-login-side { transform: translateX(100%); opacity: 0; }
        .auth-card.is-signup .auth-register-side { transform: translateX(100%); opacity: 1; z-index: 5; }
        .auth-form-content { width: 100%; max-width: 340px; display: flex; align-items: center; flex-direction: column; text-align: center; }
        .auth-eyebrow { color: #9a5a3b; font-size: 10px; font-weight: 800; letter-spacing: .2em; }
        .auth-form-content h1 { margin: 13px 0 8px; color: #3b211d; font-family: Georgia, serif; font-size: clamp(34px, 4vw, 43px); font-weight: 500; }
        .auth-form-content > p { margin: 0 0 24px; color: #806c5d; font-size: 13px; line-height: 1.7; }
        .auth-google-button { width: 100%; min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 12px; border: 1px solid #7b2927; border-radius: 8px; background: #7b2927; color: #fffaf2; font-size: 11px; font-weight: 800; letter-spacing: .07em; text-decoration: none; cursor: pointer; transition: background .2s ease, transform .2s ease; }
        .auth-google-button:hover:not(:disabled) { background: #5f1d1d; transform: translateY(-1px); }
        .auth-google-button:disabled { opacity: .55; cursor: not-allowed; }
        .auth-google-g { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: #fff; color: #4285f4; font-size: 14px; font-weight: 800; letter-spacing: 0; }
        .auth-legal { margin-top: 18px; color: #9a8a7c; font-size: 10px; line-height: 1.5; }
        .auth-error { margin: 14px 0 0 !important; color: #a12626 !important; font-size: 11px !important; line-height: 1.5 !important; overflow-wrap: anywhere; }
        .auth-status { color: #806c5d; font-size: 13px; }
        .auth-success { width: 100%; }
        .auth-success p { margin: 0 0 18px; color: #806c5d; font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
        .auth-toggle-wrap { position: absolute; inset: 0 0 0 50%; width: 50%; overflow: hidden; border-radius: 22px; z-index: 10; transition: transform .6s ease-in-out; }
        .auth-card.is-signup .auth-toggle-wrap { transform: translateX(-100%); }
        .auth-toggle { position: relative; left: -100%; width: 200%; height: 100%; color: #fffaf2; background: #7b2927; transform: translateX(0); transition: transform .6s ease-in-out; }
        .auth-card.is-signup .auth-toggle { transform: translateX(50%); }
        .auth-toggle-panel { position: absolute; top: 0; width: 50%; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; padding: 42px; text-align: center; transition: transform .6s ease-in-out; }
        .auth-toggle-left { transform: translateX(-20%); }
        .auth-card.is-signup .auth-toggle-left { transform: translateX(0); }
        .auth-toggle-right { right: 0; transform: translateX(0); }
        .auth-card.is-signup .auth-toggle-right { transform: translateX(20%); }
        .auth-toggle-mark { width: 48px; height: 48px; margin-bottom: 24px; display: grid; place-items: center; border: 1px solid rgba(255,255,255,.65); border-radius: 50%; font-family: Georgia, serif; font-size: 25px; }
        .auth-toggle-panel h2 { margin: 0 0 12px; font-family: Georgia, serif; font-size: 29px; font-weight: 500; }
        .auth-toggle-panel p { max-width: 270px; margin: 0 0 25px; color: rgba(255,250,242,.8); font-size: 13px; line-height: 1.7; }
        .auth-outline-button { min-height: 42px; padding: 0 28px; border: 1px solid rgba(255,255,255,.85); border-radius: 8px; background: transparent; color: #fff; font-size: 10px; font-weight: 800; letter-spacing: .1em; cursor: pointer; }
        .auth-outline-button:hover { background: rgba(255,255,255,.12); }
        .auth-mobile-switch { display: none; }
        @media (max-width: 700px) {
          .auth-screen { padding: 0 16px 32px; }
          .auth-header { min-height: 76px; margin-bottom: 16px; }
          .auth-card { min-height: 0; overflow: visible; border-radius: 18px; }
          .auth-form-side { position: relative; inset: auto; width: 100%; min-height: 440px; padding: 42px 25px; transform: none !important; }
          .auth-login-side { display: flex; }
          .auth-register-side { display: none; opacity: 1; }
          .auth-card.is-signup .auth-login-side { display: none; }
          .auth-card.is-signup .auth-register-side { display: flex; }
          .auth-toggle-wrap { display: none; }
          .auth-mobile-switch { min-height: 58px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 12px; border-top: 1px solid #eee2d5; color: #806c5d; font-size: 12px; }
          .auth-mobile-switch button { border: 0; background: transparent; color: #7b2927; font: inherit; font-weight: 800; cursor: pointer; }
        }
        @media (prefers-reduced-motion: reduce) {
          .auth-form-side, .auth-toggle-wrap, .auth-toggle, .auth-toggle-panel, .auth-google-button { transition: none !important; }
        }
      `}</style>
    </main>
  );
}
