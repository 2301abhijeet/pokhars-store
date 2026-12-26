"use client";

import { useState, type FormEvent } from "react";

type ShippingQuote = {
  configured: boolean;
  serviceable: boolean;
  message: string;
  source?: "shiprocket";
  courierName?: string;
  zoneName?: string;
  shippingFeePaise?: number;
  freeShippingApplied?: boolean;
  deliveryMinDays?: number;
  deliveryMaxDays?: number;
};

function money(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);
}

function deliveryDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function ShippingChecker({ subtotalPaise = 0, weightGrams = 0 }: { subtotalPaise?: number; weightGrams?: number }) {
  const [pincode, setPincode] = useState("");
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationMessage, setLocationMessage] = useState("Enter your PIN code to check delivery availability.");
  const [locationArea, setLocationArea] = useState("");
  const [isLocationBased, setIsLocationBased] = useState(false);

  async function checkPincode(pin: string) {
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setError("Please enter a valid 6-digit PIN code.");
      setQuote(null);
      return;
    }

    setBusy(true);
    setError(null);
    setQuote(null);

    try {
      const response = await fetch(
        `/api/store/shipping?pincode=${encodeURIComponent(pin)}&subtotalPaise=${Math.max(0, Math.round(subtotalPaise))}${weightGrams > 0 ? `&weightGrams=${Math.round(weightGrams)}` : ""}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => ({})) as ShippingQuote & { error?: string };
      if (!response.ok) throw new Error(data.error || "Delivery availability could not be checked.");
      setQuote(data);
      setLocationMessage(data.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Delivery availability could not be checked.");
    } finally {
      setBusy(false);
    }
  }

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLocationBased(false);
    setLocationArea("");
    await checkPincode(pincode);
  }

  async function handleUseMyLocation() {
    setError(null);
    setQuote(null);
    setLocationArea("");
    setIsLocationBased(false);

    if (!("geolocation" in navigator)) {
      setLocationMessage("Location is not available in this browser. Please type your PIN code.");
      return;
    }

    setLocating(true);
    setLocationMessage("Finding your location…");

    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${coords.latitude}&lon=${coords.longitude}`;
        const response = await fetch(url, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Could not find the PIN code for your location.");

        const data = await response.json() as {
          address?: {
            postcode?: string;
            suburb?: string;
            neighbourhood?: string;
            town?: string;
            city?: string;
            village?: string;
            district?: string;
          };
        };

        const address = data.address;
        const detected = (address?.postcode || "").replace(/[^0-9]/g, "").slice(0, 6);
        if (!/^[1-9][0-9]{5}$/.test(detected)) {
          throw new Error("We could not detect a PIN code here. Please enter it manually.");
        }

        const area = address?.suburb || address?.neighbourhood || address?.town || address?.city || address?.village || address?.district || "";
        setPincode(detected);
        setLocationArea(area);
        setIsLocationBased(true);
        setLocationMessage("Checking delivery availability for your location…");
        await checkPincode(detected);
      } catch (cause) {
        setLocationMessage(cause instanceof Error ? cause.message : "Could not detect your PIN code. Please enter it manually.");
      } finally {
        setLocating(false);
      }
    }, (cause) => {
      setLocating(false);
      setLocationMessage(cause.code === cause.PERMISSION_DENIED
        ? "Location access is off for this site. Please type your pincode."
        : "We couldn't detect your location. Please type your pincode.");
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  const deliveryMin = quote?.deliveryMinDays;
  const deliveryMax = quote?.deliveryMaxDays;
  const deliveryLabel = typeof deliveryMin === "number" && typeof deliveryMax === "number"
    ? deliveryMin === deliveryMax
      ? `Delivery by ${deliveryDate(deliveryMin)}`
      : `Delivery between ${deliveryDate(deliveryMin)} and ${deliveryDate(deliveryMax)}`
    : "Delivery available";

  return (
    <section className="shipping-checker shipping-checker-location" aria-label="Check delivery availability">
      <div className="shipping-checker-location-top">
        <h2>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v11H3zM15 10h4l3 3v5h-7zM7 18a2 2 0 1 0 4 0m7 0a2 2 0 1 0 4 0" /></svg>
          delivery date
        </h2>
        <button className="shipping-checker-location-button" type="button" onClick={() => void handleUseMyLocation()} disabled={locating || busy}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-7.1 7-13a7 7 0 1 0-14 0c0 5.9 7 13 7 13Z" /><circle cx="12" cy="9" r="2.3" /></svg>
          {locating ? "finding location…" : "use my location"}
        </button>
      </div>

      <form className="shipping-checker-location-form" onSubmit={check}>
        <input
          aria-label="delivery PIN code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          pattern="[1-9][0-9]{5}"
          placeholder="enter 6-digit PIN code"
          value={pincode}
          onChange={(event) => {
            setPincode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6));
            setQuote(null);
            setError(null);
            setLocationArea("");
            setIsLocationBased(false);
          }}
          required
        />
        <button type="submit" disabled={busy || pincode.length !== 6}>
          {busy ? "checking…" : "check"}
        </button>
      </form>

      {error ? (
        <p className="shipping-checker-location-message is-error" role="status">{error}</p>
      ) : quote?.serviceable ? (
        <div className="shipping-checker-result is-success" role="status">
          <div className="shipping-checker-delivery-line">
            <span className="shipping-checker-success-icon" aria-hidden="true">✓</span>
            <strong>{deliveryLabel}</strong>
          </div>
          <p>
            to {pincode}{locationArea ? `, ${locationArea}${isLocationBased ? " (your location)" : ""}` : ""}
          </p>
          {(quote.zoneName || quote.courierName) && (
            <small>{quote.source === "shiprocket" ? "Courier" : "Delivery zone"}: {quote.courierName || quote.zoneName}</small>
          )}
          {typeof quote.shippingFeePaise === "number" && (
            <small>Shipping: {quote.freeShippingApplied ? "Free" : money(quote.shippingFeePaise)}</small>
          )}
        </div>
      ) : quote ? (
        <p className="shipping-checker-location-message is-error" role="status">{quote.message}</p>
      ) : (
        <p className="shipping-checker-location-message" role="status">
          {busy ? "Checking delivery availability…" : locationMessage}
        </p>
      )}
    </section>
  );
}
