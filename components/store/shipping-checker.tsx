"use client";

import { useEffect, useState, type FormEvent } from "react";

type LocationSuggestion = { place_id: string; display_name: string; name: string; postcode: string; area: string; lat: number; lon: number; };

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
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState("");
  const [locationSuggestions, setLocationSuggestions] = useState<LocationSuggestion[]>([]);
  const [searchingLocations, setSearchingLocations] = useState(false);


  useEffect(() => {
    const query = locationSearch.trim();
    if (query.length < 2 || !locationPickerOpen) {
      setLocationSuggestions([]);
      setSearchingLocations(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingLocations(true);
      setLocationSuggestions([]);
      try {
        const response = await fetch(`/api/store/location-search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json() as { results?: Array<{
          id: string; name: string; displayName: string; area: string; postcode: string; lat: number; lon: number;
        }> };
        if (!response.ok) throw new Error("Location search is unavailable.");
        setLocationSuggestions((data.results || []).map((item) => ({
          place_id: item.id,
          display_name: item.displayName,
          name: item.name,
          postcode: item.postcode,
          area: item.area,
          lat: item.lat,
          lon: item.lon,
        })));
      } catch (cause) {
        if (!(cause instanceof DOMException && cause.name === "AbortError")) setLocationSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setSearchingLocations(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [locationSearch, locationPickerOpen]);

  async function chooseLocation(suggestion: LocationSuggestion) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/store/location-search?placeId=${encodeURIComponent(suggestion.place_id)}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({})) as {
        place?: { name?: string; displayName?: string; area?: string; postcode?: string };
        error?: string;
      };
      if (!response.ok || !data.place) throw new Error(data.error || "Could not verify this location. Please choose another result.");

      const pin = (data.place.postcode || "").replace(/[^0-9]/g, "").slice(0, 6);
      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        setError("Google found this place, but no 6-digit PIN code is attached to its address. Try a nearby locality or enter the PIN code manually.");
        return;
      }

      setPincode(pin);
      setLocationArea(data.place.name || data.place.area || suggestion.name);
      setIsLocationBased(true);
      setLocationSearch(data.place.displayName || suggestion.display_name);
      setLocationSuggestions([]);
      await checkPincode(pin);
      setLocationPickerOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not verify this location. Please try again.");
    } finally {
      setBusy(false);
    }
  }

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
        const response = await fetch(
          `/api/store/location-reverse?lat=${encodeURIComponent(String(coords.latitude))}&lon=${encodeURIComponent(String(coords.longitude))}`,
          { cache: "no-store" },
        );
        const data = await response.json().catch(() => ({})) as {
          postcode?: string;
          area?: string;
          formatted?: string;
          error?: string;
        };
        if (!response.ok || !data.postcode) {
          throw new Error(data.error || "We couldn't find the PIN code for your location. Please enter it manually.");
        }

        setPincode(data.postcode);
        setLocationArea(data.formatted || data.area || "");
        setIsLocationBased(true);
        setLocationMessage("Checking delivery availability for your location…");
        await checkPincode(data.postcode);
        setLocationPickerOpen(false);
      } catch (cause) {
        setLocationMessage(cause instanceof Error ? cause.message : "Could not detect your PIN code. Please enter it manually.");
      } finally {
        setLocating(false);
      }
    }, (cause) => {
      setLocating(false);
      if (cause.code === cause.PERMISSION_DENIED) {
        setLocationMessage("Location permission is blocked. Allow location access for this site in your browser's address-bar site settings, then try again.");
      } else if (cause.code === cause.POSITION_UNAVAILABLE) {
        setLocationMessage("Your device couldn't determine its location. Turn on device location services or enter your PIN code.");
      } else {
        setLocationMessage("Location request timed out. Check your device location settings and try again.");
      }
    }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 });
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
      <div className="shipping-location-card">
        <div className="shipping-location-map" aria-hidden="true">
          <svg viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice">
            <rect width="600" height="220" fill="#e9e9e9" />
            <g fill="none" stroke="#fff" strokeWidth="5">
              <path d="M-20 35 130 85 220 10 360 70 620 15M-10 160 120 120 230 210 370 130 610 190M70 -20 95 240M205 -20 180 240M340 -20 310 240M485 -20 460 240M-20 95 620 105" />
            </g>
            <g fill="none" stroke="#d3d3d3" strokeWidth="2"><path d="m0 70 170 20 80-65 100 60 120-35 130 30M0 190l160-60 80 75 130-65 230 40M145 0l-20 220m220-220-20 220m170-220-30 220" /></g>
            <path d="M300 55c-30 0-54 24-54 54 0 42 54 91 54 91s54-49 54-91c0-30-24-54-54-54Z" fill="#80bd37"/><circle cx="300" cy="109" r="19" fill="#fff"/>
          </svg>
        </div>
        <div className="shipping-location-card-bottom">
          <div className="shipping-location-card-copy">
            <strong>{locationArea || (pincode ? "Delivery location" : "Choose your delivery location")}</strong>
            <span>{pincode ? `PIN code · ${pincode}` : "Detect your location or enter a PIN code"}</span>
            {isLocationBased && pincode && <small>Detected from your current location</small>}
          </div>
          <button className="shipping-location-edit" type="button" aria-label="Change delivery location" onClick={() => setLocationPickerOpen(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5a2.8 2.8 0 0 0-4-4L4 16.5Z"/><path d="m14.5 5.5 4 4"/></svg>
          </button>
        </div>
      </div>
      {quote?.serviceable && <div className="shipping-checker-result is-success" role="status">
        <div className="shipping-checker-delivery-line"><span className="shipping-checker-success-icon" aria-hidden="true">✓</span><strong>{deliveryLabel}</strong></div>
        <p>to {pincode}{locationArea ? `, ${locationArea}` : ""}</p>
        {(quote.zoneName || quote.courierName) && <small>{quote.source === "shiprocket" ? "Courier" : "Delivery zone"}: {quote.courierName || quote.zoneName}</small>}
        {typeof quote.shippingFeePaise === "number" && <small>Shipping: {quote.freeShippingApplied ? "Free" : money(quote.shippingFeePaise)}</small>}
      </div>}
      {quote && !quote.serviceable && <p className="shipping-checker-location-message is-error" role="status">{quote.message}</p>}
      {error && <p className="shipping-checker-location-message is-error" role="status">{error}</p>}
      {locationPickerOpen && <div className="shipping-location-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLocationPickerOpen(false); }}>
        <section className="shipping-location-modal" role="dialog" aria-modal="true" aria-labelledby="shipping-location-modal-title">
          <button className="shipping-location-modal-close" type="button" aria-label="Close location picker" onClick={() => setLocationPickerOpen(false)}>×</button>
          <h3 id="shipping-location-modal-title">Change Location</h3>
          <div className="shipping-location-modal-options">
            <button className="shipping-location-detect" type="button" disabled={locating || busy} onClick={() => void handleUseMyLocation()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-7.1 7-13a7 7 0 1 0-14 0c0 5.9 7 13 7 13Z"/><circle cx="12" cy="9" r="2.3"/></svg>
              {locating ? "Detecting location…" : "Detect my location"}
            </button>
            <span className="shipping-location-or">OR</span>
            <div className="shipping-location-search-wrap">
              <form className="shipping-location-search" onSubmit={async (event) => {
                event.preventDefault();
                if (/^[1-9][0-9]{5}$/.test(locationSearch.trim())) { setPincode(locationSearch.trim()); await checkPincode(locationSearch.trim()); setLocationPickerOpen(false); }
                else if (locationSuggestions[0]) await chooseLocation(locationSuggestions[0]);
              }}>
                <input aria-label="Search delivery location by area, city or PIN code" autoComplete="off" placeholder="Search area, landmark, city or PIN code" value={locationSearch} onChange={(event) => { setLocationSearch(event.target.value); setQuote(null); setError(null); setLocationArea(""); setIsLocationBased(false); }} />
                {locationSearch && <button className="shipping-location-clear" type="button" aria-label="Clear location search" title="Clear search" onClick={() => { setLocationSearch(""); setLocationSuggestions([]); setSearchingLocations(false); setQuote(null); setError(null); setLocationArea(""); setIsLocationBased(false); }}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></button>}
              </form>
              {(searchingLocations || locationSuggestions.length > 0) && <div className="shipping-location-suggestions" role="listbox" aria-label="Matching delivery locations">
                {searchingLocations && <p className="shipping-location-search-hint">Searching places across India…</p>}{!searchingLocations && locationSearch.trim().length >= 2 && locationSuggestions.length === 0 && <p className="shipping-location-search-hint">No matching place found. Try a shorter name, nearby area or PIN code.</p>}
                {locationSuggestions.map((suggestion) => <button className="shipping-location-suggestion" type="button" role="option" key={suggestion.place_id} onClick={() => void chooseLocation(suggestion)}>
                  <span className="shipping-location-suggestion-pin" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0Z" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="10" r="2.7" stroke="currentColor" strokeWidth="1.9"/></svg></span><span><strong>{suggestion.name}</strong><small>{suggestion.area || suggestion.display_name}</small></span>
                </button>)}
              </div>}
            </div>
          </div>
          {(locating || busy) && <div className="shipping-location-loading" role="status" aria-live="polite">
            <span className="shipping-location-loading-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0Z" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="10" r="2.7" stroke="currentColor" strokeWidth="1.9"/></svg></span>
            <span className="shipping-location-loading-copy">
              <strong>{locating ? "Finding your place" : "Checking delivery"}</strong>
              <small>{locating ? "Looking around to find the right location" : "Checking delivery availability for this PIN code"}</small>
              <span className="shipping-location-loading-track" aria-hidden="true"><i /></span>
            </span>
          </div>}
          {!locating && !busy && error && <p className="shipping-location-modal-status is-error">{error}</p>}
        </section>
      </div>}
    </section>
  );}
