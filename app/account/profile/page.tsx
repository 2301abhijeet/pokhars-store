"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { updateProfile } from "firebase/auth";
import { useAuth } from "@/components/auth/auth-provider";
import { LogoutConfirmButton } from "@/components/account/logout-confirmation";
import {
  ensureCustomerProfile,
  getCustomerProfile,
  saveCustomerProfile,
  type CustomerProfile,
} from "@/lib/firebase/profile";

type EditSection = "personal" | "mobile" | null;

const emptyProfile: CustomerProfile = {
  firstName: "",
  lastName: "",
  gender: "",
  profileEmail: "",
  mobileNumber: "",
};

export default function MyProfilePage() {
  const { user, loading, signOut } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile>(emptyProfile);
  const [draft, setDraft] = useState<CustomerProfile>(emptyProfile);
  const [editing, setEditing] = useState<EditSection>(null);
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    if (loading) return () => { active = false; };
    if (!user) {
      setLoadingProfile(false);
      return () => { active = false; };
    }
    setLoadingProfile(true);
    void (async () => {
      try {
        // Create or repair the signed-in customer's own profile document here.
        // AuthProvider intentionally does not write Firestore, so this is the
        // single profile bootstrap path for this page.
        await ensureCustomerProfile(user);
        const next = await getCustomerProfile(user);
        if (active) {
          setProfile(next);
          setDraft(next);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Your profile could not be loaded.");
      } finally {
        if (active) setLoadingProfile(false);
      }
    })();
    return () => { active = false; };
  }, [user, loading]);

  function startEdit(section: Exclude<EditSection, null>) {
    setDraft(profile);
    setEditing(section);
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setDraft(profile);
    setEditing(null);
    setError("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !editing || saving) return;
    const values = editing === "personal"
      ? { firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), gender: draft.gender }
      : { mobileNumber: draft.mobileNumber.trim() };
    if (editing === "personal" && !draft.firstName.trim()) {
      setError("Please enter your first name.");
      return;
    }
    if (editing === "mobile" && draft.mobileNumber.trim() && !/^\+?[0-9\s()-]{10,16}$/.test(draft.mobileNumber.trim())) {
      setError("Please enter a valid mobile number.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await saveCustomerProfile(user, values);
      const next = { ...profile, ...values } as CustomerProfile;
      if (editing === "personal") {
        const updatedDisplayName = [next.firstName, next.lastName].filter(Boolean).join(" ").trim();
        if (updatedDisplayName) {
          try {
            await updateProfile(user, { displayName: updatedDisplayName });
          } catch (authProfileError) {
            // Firestore remains the source of truth for profile fields; keep the
            // page updated even if Firebase Auth profile metadata cannot refresh.
            console.error("Could not sync the Firebase Auth display name:", authProfileError);
          }
        }
      }
      setProfile(next);
      setDraft(next);
      setEditing(null);
      setSuccess("Your profile details have been saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your profile details could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty">Loading your account…</div></main>;
  if (!user) return <main className="site-shell customer-account-page"><div className="customer-account-content customer-account-empty"><h2>Sign in to view your profile.</h2><Link href="/sign-in">Sign in / create account ↗</Link></div></main>;

  return (
    <main className="site-shell customer-account-page">
      <div className="announcement"><span>Made in Bihar</span><b>✳</b><span>Your POKHAR’S account</span><b>✳</b><span>Snack happy</span></div>
      <header className="site-header customer-account-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home"><span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span></Link>
        <nav className="customer-account-nav"><Link href="/account">My account</Link><Link href="/">Back to shop ↗</Link></nav>
      </header>

      <section className="customer-account-content customer-account-dashboard">
        <div className="customer-account-layout">
          <aside className="customer-account-sidebar" aria-label="Account navigation">
            <div className="customer-sidebar-identity">
              <span className="customer-sidebar-avatar">{(profile.firstName || user.displayName || user.email || "P").slice(0, 1).toUpperCase()}</span>
              <strong>{[profile.firstName, profile.lastName].filter(Boolean).join(" ") || user.displayName || "POKHAR’S customer"}</strong>
              <small>{user.email || "Signed in to POKHAR’S"}</small>
            </div>
            <nav className="customer-sidebar-nav">
              <Link href="/account/profile" className="customer-sidebar-link is-active" aria-current="page">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="8" r="3"/><path d="M8 18a4 4 0 0 1 8 0"/></svg>
                <span>My Profile</span>
              </Link>
              <Link href="/account/addresses" className="customer-sidebar-link">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg>
                <span>My addresses</span>
              </Link>
              <Link href="/account" className="customer-sidebar-link">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>
                <span>My orders</span>
              </Link>
              <Link href="/account/coupons" className="customer-sidebar-link">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M10.5 9h6M10.5 12h6"/></svg>
                <span>Coupon</span>
              </Link>
              <Link href="/account/privacy" className="customer-sidebar-link">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
                <span>Account privacy</span>
              </Link>
              <LogoutConfirmButton onConfirm={signOut} />
            </nav>
          </aside>

          <section className="customer-orders-panel customer-profile-panel">
            <style jsx global>{`
              .customer-profile-panel { padding: clamp(22px,3vw,38px); }
              .customer-profile-panel h1 { margin:0 0 28px; color:#38211d; font-size:clamp(27px,3vw,36px); }
              .customer-profile-section { padding:0 0 28px; margin:0 0 30px; border-bottom:1px solid rgba(74,33,28,.12); }
              .customer-profile-section:last-of-type { margin-bottom:0; border-bottom:0; }
              .customer-profile-section-heading { display:flex; align-items:center; gap:28px; margin-bottom:24px; }
              .customer-profile-section-heading h2 { margin:0; color:#282828; font-size:clamp(20px,2vw,25px); }
              .customer-profile-edit { padding:3px 0; border:0; background:transparent; color:#2f73d9; font:700 16px/1.3 inherit; cursor:pointer; }
              .customer-profile-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px 22px; }
              .customer-profile-field { display:flex; min-width:0; flex-direction:column; gap:8px; color:#4b403b; font-size:13px; font-weight:700; }
              .customer-profile-field input { width:100%; min-height:54px; padding:0 18px; border:1px solid #d8d4ce; border-radius:5px; background:#fafafa; color:#4b403b; font:500 16px/1.4 inherit; outline:none; }
              .customer-profile-field input:focus { border-color:#a52b31; box-shadow:0 0 0 3px rgba(165,43,49,.1); }
              .customer-profile-field input:read-only { color:#777; pointer-events:none; cursor:default; user-select:text; }
              .customer-profile-field input:read-only:focus { outline:none; border-color:#d8d4ce; box-shadow:none; }
              .customer-profile-gender.is-readonly { pointer-events:none; user-select:none; }
              .customer-profile-gender.is-readonly label { cursor:default; }
              .customer-profile-gender { display:flex; flex-wrap:wrap; gap:26px; align-items:center; min-height:46px; color:#666; }
              .customer-profile-gender label { display:flex; align-items:center; gap:10px; font-size:16px; font-weight:600; cursor:pointer; }
              .customer-profile-gender input[type="radio"] {
                appearance: auto;
                -webkit-appearance: radio;
                display: inline-block;
                flex: 0 0 20px;
                width: 20px;
                min-width: 20px;
                height: 20px;
                min-height: 20px;
                margin: 0;
                padding: 0;
                border: 0;
                border-radius: 50%;
                background: transparent;
                box-shadow: none;
                accent-color: #911c22;
                cursor: pointer;
              }
              .customer-profile-gender input[type="radio"]:focus-visible {
                outline: 2px solid #911c22;
                outline-offset: 3px;
              }
              .customer-profile-actions { display:flex; gap:10px; margin-top:18px; }
              .customer-profile-save,.customer-profile-cancel { min-height:40px; padding:0 18px; border-radius:7px; font:700 12px/1 inherit; letter-spacing:.04em; cursor:pointer; }
              .customer-profile-save { border:1px solid #911c22; background:#911c22; color:#fff8ed; }
              .customer-profile-cancel { border:1px solid #d7c8b5; background:transparent; color:#4b403b; }
              .customer-profile-save:disabled { opacity:.6; cursor:wait; }
              .customer-profile-message { margin:0 0 18px; font-size:13px; }
              .customer-profile-message.is-error { color:#a3292f; }
              .customer-profile-message.is-success { color:#247346; }
              .customer-profile-note { margin:10px 0 0; color:#786d64; font-size:12px; line-height:1.5; }
              @media(max-width:620px) { .customer-profile-fields { grid-template-columns:1fr; gap:14px; } .customer-profile-panel { padding:20px 16px; } .customer-profile-section-heading { gap:18px; } }
            `}</style>
            <h1>My Profile</h1>
            {loadingProfile ? <div className="customer-account-empty">Loading your profile…</div> : <>
              {error && <p className="customer-profile-message is-error" role="alert">{error}</p>}
              {success && <p className="customer-profile-message is-success" role="status">{success}</p>}

              <section className="customer-profile-section">
                <div className="customer-profile-section-heading"><h2>Personal Information</h2>{editing !== "personal" && <button className="customer-profile-edit" type="button" onClick={() => startEdit("personal")}>Edit</button>}</div>
                <form onSubmit={handleSave}>
                  <div className="customer-profile-fields">
                    <label className="customer-profile-field"><span>First Name</span><input value={editing === "personal" ? draft.firstName : profile.firstName} readOnly={editing !== "personal"} tabIndex={editing === "personal" ? 0 : -1} onChange={(event) => setDraft((current) => ({ ...current, firstName: event.target.value }))} autoComplete="given-name" maxLength={60} /></label>
                    <label className="customer-profile-field"><span>Last Name</span><input value={editing === "personal" ? draft.lastName : profile.lastName} readOnly={editing !== "personal"} tabIndex={editing === "personal" ? 0 : -1} onChange={(event) => setDraft((current) => ({ ...current, lastName: event.target.value }))} autoComplete="family-name" maxLength={60} /></label>
                  </div>
                  <div className="customer-profile-field" style={{marginTop:22}}><span>Your Gender</span><div className={`customer-profile-gender ${editing === "personal" ? "is-editing" : "is-readonly"}`}>
                    {(["Male","Female"] as const).map((value) => <label key={value}><input type="radio" name="profile-gender" value={value} checked={(editing === "personal" ? draft.gender : profile.gender) === value} disabled={editing !== "personal"} onChange={() => setDraft((current) => ({ ...current, gender:value }))} />{value}</label>)}
                  </div></div>
                  {editing === "personal" && <div className="customer-profile-actions"><button className="customer-profile-save" type="submit" disabled={saving}>{saving ? "SAVING…" : "SAVE CHANGES"}</button><button className="customer-profile-cancel" type="button" onClick={cancelEdit} disabled={saving}>CANCEL</button></div>}
                </form>
              </section>

              <section className="customer-profile-section">
                <div className="customer-profile-section-heading"><h2>Email Address</h2></div>
                <div className="customer-profile-fields">
                  <label className="customer-profile-field"><span>Email Address</span><input type="email" value={user.email ?? ""} readOnly tabIndex={-1} autoComplete="email" /></label>
                </div>
                <p className="customer-profile-note">Your account email is managed by your sign-in provider and cannot be changed here.</p>
              </section>

              <section className="customer-profile-section">
                <div className="customer-profile-section-heading"><h2>Mobile Number</h2>{editing !== "mobile" && <button className="customer-profile-edit" type="button" onClick={() => startEdit("mobile")}>Edit</button>}</div>
                <form onSubmit={handleSave}>
                  <div className="customer-profile-fields"><label className="customer-profile-field"><span>Mobile Number</span><input type="tel" value={editing === "mobile" ? draft.mobileNumber : profile.mobileNumber} readOnly={editing !== "mobile"} tabIndex={editing === "mobile" ? 0 : -1} onChange={(event) => setDraft((current) => ({ ...current, mobileNumber: event.target.value }))} autoComplete="tel" maxLength={16} placeholder="Add your mobile number" /></label></div>
                  {editing === "mobile" && <div className="customer-profile-actions"><button className="customer-profile-save" type="submit" disabled={saving}>{saving ? "SAVING…" : "SAVE CHANGES"}</button><button className="customer-profile-cancel" type="button" onClick={cancelEdit} disabled={saving}>CANCEL</button></div>}
                  <p className="customer-profile-note">This is your POKHAR’S contact number. It does not change your Google sign-in details.</p>
                </form>
              </section>
            </>}
          </section>
        </div>
      </section>
      <footer className="site-footer address-footer" id="footer">
        <section className="footer-newsletter" aria-label="POKHAR’S newsletter">
          <div>
            <p className="footer-kicker">A little note from Bihar</p>
            <h2>Good things,<br /><span>straight to your inbox.</span></h2>
            <p>New flavours, fresh batches and little stories from our side of the map.</p>
          </div>
          <form className="footer-subscribe" action="mailto:officialpokhars@gmail.com" method="post" encType="text/plain">
            <label htmlFor="footer-email">Your email address</label>
            <div>
              <input id="footer-email" type="email" name="email" placeholder="you@example.com" required />
              <button type="submit">Say hello ↗</button>
            </div>
            <small>We’ll only use your email to reply to your note.</small>
          </form>
        </section>
        <div className="footer-main">
          <div className="footer-brand-column">
            <Link className="footer-logo-link" href="/#top" aria-label="POKHAR’S home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="footer-logo-image" src="/images/Pokhar%E2%80%99s%20Logo%20with%20Swoosh.png" alt="POKHAR’S logo" />
            </Link>
            <p>Rooted in Bihar. Made for your snack break.</p>
            <div className="footer-socials">
              <a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a>
              <a href="https://www.youtube.com/" target="_blank" rel="noreferrer">YouTube</a>
            </div>
          </div>
          <div className="footer-links">
            <div>
              <strong>The good stuff</strong>
              <Link href="/#flavours">Shop all flavours</Link>
              <Link href="/our-story">Our story</Link>
              <Link href="/#heritage">Mithila roots</Link>
              <Link href="/#combo-builder">Build a combo</Link>
            </div>
            <div>
              <strong>Need a hand?</strong>
              <Link href="/shipping-policy">Shipping &amp; delivery</Link>
              <Link href="/contact">Contact us</Link>
              <Link href="#top">Back to top ↑</Link>
            </div>
            <div>
              <strong>Come say hello</strong>
              <a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a>
              <span>Made with roots &amp; heart<br />in Bihar, India</span>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} POKHAR’S. All rights reserved.</span>
          <span>Good mood. Great crunch. · Bihar, India</span>
        </div>
      </footer>
    </main>
  );
}
