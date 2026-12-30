"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  deleteCustomerAddress,
  makeCustomerAddressDefault,
  saveCustomerAddress,
  subscribeToCustomerAddresses,
  type AddressInput,
  type CustomerAddress,
} from "@/lib/firebase/addresses";

function HomeBadgeIcon() {
  return (
    <span className="saved-address-icon" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/social-icons/home.png" alt="" />
    </span>
  );
}

type FormState = {
  recipientName: string;
  phone: string;
  alternatePhone: string;
  addressType: "Home" | "Work";
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

const emptyForm: FormState = {
  recipientName: "",
  phone: "",
  alternatePhone: "",
  addressType: "Home",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  isDefault: false,
};

function toForm(address: CustomerAddress): FormState {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    alternatePhone: address.alternatePhone ?? "",
    addressType: address.addressType === "Work" ? "Work" : "Home",
    line1: address.line1,
    line2: address.line2 ?? "",
    landmark: address.landmark ?? "",
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    isDefault: address.isDefault,
  };
}

function validateForm(form: FormState): string | null {
  if (!form.recipientName.trim()) return "Enter the recipient's full name.";
  if (!/^\+?[0-9\s-]{10,15}$/.test(form.phone.trim())) return "Enter a valid phone number (10–15 digits).";
  if (!form.line1.trim()) return "Enter the house number and street address.";
  if (!form.city.trim()) return "Enter the city or town.";
  if (!form.state.trim()) return "Enter the state.";
  if (!/^[1-9][0-9]{5}$/.test(form.pincode.trim())) return "Enter a valid 6-digit Indian PIN code.";
  return null;
}

export default function AddressesPage() {
  const { user, loading: authLoading } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [detectingAddress, setDetectingAddress] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setAddresses([]);
      setAddressesLoading(false);
      return;
    }

    setAddressesLoading(true);
    const unsubscribe = subscribeToCustomerAddresses(
      user.uid,
      (nextAddresses) => {
        setAddresses(nextAddresses);
        setAddressesLoading(false);
      },
      (cause) => {
        setError(cause.message || "Your saved addresses could not be loaded.");
        setAddressesLoading(false);
      },
    );

    return unsubscribe;
  }, [user, authLoading]);

  const updateField = useCallback(
    (field: keyof FormState, value: string | boolean) => {
      setForm((current) => ({ ...current, [field]: value }));
    },
    [],
  );

  function startAdd() {
    setEditingId(null);
    setForm({ ...emptyForm, isDefault: addresses.length === 0 });
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  function startEdit(address: CustomerAddress) {
    setEditingId(address.id);
    setForm(toForm(address));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  function cancelForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
  }

  async function handleDetectAddress() {
    setError(null);
    setLocationStatus(null);
    if (!("geolocation" in navigator)) {
      setLocationStatus("Location is not available in this browser. Please enter your address manually.");
      return;
    }
    setDetectingAddress(true);
    setLocationStatus("Finding your current location…");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const response = await fetch(`/api/store/location-reverse?lat=${encodeURIComponent(String(coords.latitude))}&lon=${encodeURIComponent(String(coords.longitude))}`, { cache: "no-store" });
        const data = await response.json().catch(() => ({})) as {
          postcode?: string; area?: string; formatted?: string; addressLine1?: string;
          locality?: string; city?: string; state?: string; error?: string;
        };
        if (!response.ok || !data.postcode) throw new Error(data.error || "Could not detect a complete address. Please enter it manually.");
        setForm((current) => ({
          ...current,
          line1: data.addressLine1 || current.line1,
          line2: data.locality || current.line2,
          city: data.city || current.city,
          state: data.state || current.state,
          pincode: data.postcode || current.pincode,
        }));
        setLocationStatus("Location detected. Please review the filled address before saving.");
      } catch (cause) {
        setLocationStatus(cause instanceof Error ? cause.message : "Could not detect your address. Please try again.");
      } finally {
        setDetectingAddress(false);
      }
    }, (cause) => {
      setDetectingAddress(false);
      if (cause.code === cause.PERMISSION_DENIED) setLocationStatus("Location permission is blocked. Allow location access for this site in your browser settings, then try again.");
      else if (cause.code === cause.POSITION_UNAVAILABLE) setLocationStatus("Your device couldn't determine its location. Turn on location services or enter the address manually.");
      else setLocationStatus("Location request timed out. Please try again or enter the address manually.");
    }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    const validationError = validateForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload: AddressInput = {
      ...form,
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      alternatePhone: form.alternatePhone.trim(),
      addressType: form.addressType,
      line1: form.line1.trim(),
      line2: form.line2.trim(),
      landmark: form.landmark.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      isDefault: form.isDefault,
    };

    try {
      await saveCustomerAddress(user.uid, editingId, payload);
      setSuccess(editingId ? "Address updated successfully." : "Address saved successfully.");
      cancelForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Address could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMakeDefault(addressId: string) {
    if (!user) return;
    setBusyId(addressId);
    setError(null);
    setSuccess(null);
    try {
      await makeCustomerAddressDefault(user.uid, addressId);
      setSuccess("Default delivery address updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Default address could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(address: CustomerAddress) {
    if (!user) return;
    const confirmed = window.confirm(
      `Delete the delivery address for ${address.recipientName} at ${address.city}?`,
    );
    if (!confirmed) return;

    setBusyId(address.id);
    setError(null);
    setSuccess(null);
    try {
      await deleteCustomerAddress(user.uid, address.id);
      setSuccess("Address deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Address could not be deleted.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main id="top" className="site-shell address-page">
      <div className="announcement">
        <span>Made in Bihar</span><b>✳</b><span>Your details, your way</span><b>✳</b><span>Snack happy</span>
      </div>

      <header className="site-header address-header">
        <Link className="brand" href="/">
          <span className="brand-mark">P</span>
          <span className="brand-word">POKHAR’S</span>
          <span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <Link className="address-back-link" href="/">Back to shop ↗</Link>
      </header>

      <section className="address-heritage-hero" aria-label="A Mithila welcome to your address book">
        <div className="address-heritage-art">
          {/* These are the exact uploaded PNG assets from public/images. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="address-heritage-text"
            src="/images/नीचाँ%20देल%20गेल%20%E2%80%94%20पता%20भरू.png"
            alt="नीचाँ देल गेल — पता भरू"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="address-heritage-house"
            src="/images/Madhubani%20Thatched%20House%20Illustration%20(1).png"
            alt="Madhubani thatched house illustration"
          />
        </div>
      </section>

      <section className="addresses-content">
        <div className="addresses-heading">
          <div>
            <p className="section-kicker">Your account</p>
            <h1>Delivery <span>addresses</span></h1>
            <p className="addresses-subtitle">
              Keep your favourite delivery spots handy for a quicker checkout.
            </p>
            {user?.email && <p className="addresses-user">{user.email}</p>}
          </div>
          {!formOpen && user && (
            <button className="address-primary-button" type="button" onClick={startAdd}>
              <b>+</b> Add new address
            </button>
          )}
        </div>

        {authLoading ? (
          <div className="addresses-empty">Checking your account…</div>
        ) : !user ? (
          <div className="addresses-empty">
            <HomeBadgeIcon />
            <h2>Sign in to manage your addresses.</h2>
            <p>Your saved delivery addresses are private to your POKHAR’S account.</p>
            <Link className="address-primary-button" href="/">Go to sign in ↗</Link>
          </div>
        ) : (
          <>
            {error && <p className="address-message is-error" role="alert">{error}</p>}
            {success && <p className="address-message is-success" role="status">{success}</p>}

            {formOpen && (
              <form className="address-form-card" onSubmit={handleSubmit}>
                <div className="address-form-heading">
                  <div>
                    <p className="section-kicker">Delivery details</p>
                    <h2>{editingId ? "Edit address" : "Add a new address"}</h2>
                  </div>
                  <button className="address-text-button" type="button" onClick={cancelForm}>Cancel</button>
                </div>

                <div className="address-detect-card">
                  <div className="address-detect-pin" aria-hidden="true">
                    <svg viewBox="0 0 100 120">
                      <path d="M50 5C25 5 5 25 5 50c0 34 45 65 45 65s45-31 45-65C95 25 75 5 50 5Z" fill="#92252b"/>
                      <circle cx="50" cy="48" r="17" fill="#fffaf0"/>
                    </svg>
                  </div>
                  <div className="address-detect-copy">
                    <strong>Use your current location</strong>
                    <span>Detect your location and automatically fill your address</span>
                    {locationStatus && <small role="status">{locationStatus}</small>}
                  </div>
                  <button className="address-detect-button" type="button" disabled={detectingAddress} onClick={() => void handleDetectAddress()}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-7.1 7-13a7 7 0 1 0-14 0c0 5.9 7 13 7 13Z"/><circle cx="12" cy="9" r="2.3"/></svg>
                    {detectingAddress ? "Detecting…" : "Detect my location"}
                  </button>
                </div>

                <div className="address-fields-grid">
                  <label className="address-field">
                    <span>Recipient name *</span>
                    <input autoComplete="name" value={form.recipientName} onChange={(event) => updateField("recipientName", event.target.value)} placeholder="Full name" maxLength={80} required />
                  </label>
                  <label className="address-field">
                    <span>Mobile number *</span>
                    <input autoComplete="tel" inputMode="tel" value={form.phone} onChange={(event) => updateField("phone", event.target.value)} placeholder="10-digit mobile number" maxLength={15} required />
                  </label>
                  <fieldset className="address-type-field address-field-wide">
                    <legend>Address type</legend>
                    <label><input type="radio" name="addressType" value="Home" checked={form.addressType === "Home"} onChange={() => updateField("addressType", "Home")} /><span>Home</span></label>
                    <label><input type="radio" name="addressType" value="Work" checked={form.addressType === "Work"} onChange={() => updateField("addressType", "Work")} /><span>Work</span></label>
                  </fieldset>
                  <label className="address-field address-field-wide">
                    <span>Alternate phone (optional)</span>
                    <input autoComplete="tel" inputMode="tel" value={form.alternatePhone} onChange={(event) => updateField("alternatePhone", event.target.value)} placeholder="Alternate mobile number" maxLength={15} />
                  </label>
                  <label className="address-field address-field-wide">
                    <span>House / flat / street *</span>
                    <input autoComplete="address-line1" value={form.line1} onChange={(event) => updateField("line1", event.target.value)} placeholder="House no., building, street" maxLength={160} required />
                  </label>
                  <label className="address-field">
                    <span>Area / locality</span>
                    <input autoComplete="address-line2" value={form.line2} onChange={(event) => updateField("line2", event.target.value)} placeholder="Locality or area" maxLength={100} />
                  </label>
                  <label className="address-field">
                    <span>Landmark</span>
                    <input value={form.landmark} onChange={(event) => updateField("landmark", event.target.value)} placeholder="Nearby landmark (optional)" maxLength={100} />
                  </label>
                  <label className="address-field">
                    <span>City / town *</span>
                    <input autoComplete="address-level2" value={form.city} onChange={(event) => updateField("city", event.target.value)} placeholder="City" maxLength={80} required />
                  </label>
                  <label className="address-field">
                    <span>State *</span>
                    <input autoComplete="address-level1" value={form.state} onChange={(event) => updateField("state", event.target.value)} placeholder="State" maxLength={80} required />
                  </label>
                  <label className="address-field">
                    <span>Pin code *</span>
                    <input autoComplete="postal-code" inputMode="numeric" value={form.pincode} onChange={(event) => updateField("pincode", event.target.value.replace(/[^0-9]/g, "").slice(0, 6))} placeholder="6-digit PIN code" maxLength={6} required />
                  </label>
                </div>

                <label className="address-default-check">
                  <input type="checkbox" checked={form.isDefault} onChange={(event) => updateField("isDefault", event.target.checked)} />
                  <span>Set as my default delivery address</span>
                </label>

                {error && <p className="address-message is-error" role="alert">{error}</p>}

                <div className="address-form-actions">
                  <button className="address-primary-button" type="submit" disabled={saving}>
                    {saving ? "Saving…" : editingId ? "Save changes" : "Save address"}
                  </button>
                  <button className="address-text-button" type="button" onClick={cancelForm} disabled={saving}>Cancel</button>
                </div>
              </form>
            )}

            {addressesLoading ? (
              <div className="addresses-empty">Loading your saved addresses…</div>
            ) : addresses.length === 0 && !formOpen ? (
              <div className="addresses-empty">
                <span className="addresses-empty-icon">⌂</span>
                <h2>No delivery addresses saved yet.</h2>
                <p>Add an address now. You can change it any time before checkout.</p>
                <button className="address-primary-button" type="button" onClick={startAdd}>Add your first address</button>
              </div>
            ) : (
              <div className="addresses-grid">
                {addresses.map((address) => (
                  <article className="saved-address-card" key={address.id}>
                    <div className="saved-address-top">
                      <HomeBadgeIcon />
                      {address.isDefault && <span className="default-address-badge">Default</span>}
                    </div>
                    <h2>{address.recipientName}</h2>
                    <p className="saved-address-phone">{address.phone}</p>
                    {address.alternatePhone && <p className="saved-address-phone">Alt: {address.alternatePhone}</p>}
                    <span className="saved-address-type">{address.addressType ?? "Home"}</span>
                    <p className="saved-address-lines">
                      {address.line1}
                      {address.line2 && <><br />{address.line2}</>}
                      {address.landmark && <><br />Near {address.landmark}</>}
                      <br />{address.city}, {address.state} – {address.pincode}
                      <br />India
                    </p>
                    <div className="saved-address-actions">
                      {!address.isDefault && (
                        <button className="address-text-button" type="button" disabled={busyId === address.id} onClick={() => void handleMakeDefault(address.id)}>
                          {busyId === address.id ? "Please wait…" : "MAKE Default"}
                        </button>
                      )}
                      <button className="address-text-button" type="button" disabled={busyId === address.id} onClick={() => startEdit(address)}>Edit</button>
                      <button className="address-delete-button" type="button" disabled={busyId === address.id} onClick={() => void handleDelete(address)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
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
