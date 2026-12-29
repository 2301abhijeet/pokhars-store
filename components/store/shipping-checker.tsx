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
    if (query.length < 3 || !locationPickerOpen) {
      setLocationSuggestions([]);
      setSearchingLocations(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingLocations(true);
      try {
        const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lang=en&limit=15`, {
          signal: controller.signal, headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Location search is unavailable.");
        const data = await response.json() as { features?: Array<{
          properties?: { osm_id?: number; name?: string; street?: string; district?: string; city?: string; county?: string; state?: string; country?: string; countrycode?: string; postcode?: string; };
          geometry?: { coordinates?: [number, number] };
        }> };
        const mapped: LocationSuggestion[] = (data.features || [])
          .filter((f) => (f.properties?.countrycode || "").toUpperCase() === "IN" && f.geometry?.coordinates?.length === 2)
          .map((f, index) => {
            const p = f.properties || {};
            const coords = f.geometry!.coordinates!;
            const area = [p.street, p.district, p.city || p.county, p.state, "India"].filter(Boolean).join(", ");
            return {
              place_id: `photon-${p.osm_id || index}-${index}`,
              display_name: [p.name, area].filter(Boolean).join(", "),
              name: p.name || p.district || p.city || p.county || "Delivery location",
              postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6),
              area, lon: coords[0], lat: coords[1],
            };
          });
        const unique = mapped.filter((item, index, all) =>
          all.findIndex((other) => other.display_name.toLowerCase() === item.display_name.toLowerCase()) === index
        ).slice(0, 10);
        setLocationSuggestions(unique);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=10&q=${encodeURIComponent(query)}`, {
            signal: controller.signal, headers: { Accept: "application/json" },
          });
          if (!response.ok) throw new Error("Location search is unavailable.");
          const results = await response.json() as Array<{
            place_id: number; display_name: string; lat: string; lon: string; name?: string;
            address?: { postcode?: string; suburb?: string; neighbourhood?: string; town?: string; city?: string; village?: string; county?: string; state_district?: string; state?: string; };
          }>;
          setLocationSuggestions(results.map((item) => {
            const a = item.address || {};
            const area = a.suburb || a.neighbourhood || a.town || a.city || a.village || a.county || a.state_district || "";
            return { place_id: `nominatim-${item.place_id}`, display_name: item.display_name, name: item.name || area || item.display_name.split(",")[0], postcode: (a.postcode || "").replace(/[^0-9]/g, "").slice(0, 6), area: [area, a.state, "India"].filter(Boolean).join(", "), lat: Number(item.lat), lon: Number(item.lon) };
          }));
        } catch (fallbackCause) {
          if (!(fallbackCause instanceof DOMException && fallbackCause.name === "AbortError")) setLocationSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) setSearchingLocations(false);
      }
    }, 450);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [locationSearch, locationPickerOpen]);

  async function chooseLocation(suggestion: LocationSuggestion) {
    let pin = suggestion.postcode;
    if (!/^[1-9][0-9]{5}$/.test(pin) && Number.isFinite(suggestion.lat) && Number.isFinite(suggestion.lon)) {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${suggestion.lat}&lon=${suggestion.lon}`, { headers: { Accept: "application/json" } });
        if (response.ok) {
          const data = await response.json() as { address?: { postcode?: string } };
          pin = (data.address?.postcode || "").replace(/[^0-9]/g, "").slice(0, 6);
        }
      } catch { /* The manual PIN option remains available if reverse lookup fails. */ }
    }
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setError("We found this place, but its PIN code is not available in the map data. Try a nearby locality or enter the 6-digit PIN code.");
      return;
    }
    setPincode(pin);
    setLocationArea(suggestion.name || suggestion.area);
    setIsLocationBased(true);
    setLocationSearch(suggestion.display_name);
    setLocationSuggestions([]);
    await checkPincode(pin);
    setLocationPickerOpen(false);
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
        setLocationPickerOpen(false);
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
                <input aria-label="Search delivery location by area, city or PIN code" autoComplete="off" placeholder="Search area, city or PIN code" value={locationSearch} onChange={(event) => { setLocationSearch(event.target.value); setQuote(null); setError(null); setLocationArea(""); setIsLocationBased(false); }} />
              </form>
              {(searchingLocations || locationSuggestions.length > 0) && <div className="shipping-location-suggestions" role="listbox" aria-label="Matching delivery locations">
                {searchingLocations && <p className="shipping-location-search-hint">Searching locations…</p>}
                {locationSuggestions.map((suggestion) => <button className="shipping-location-suggestion" type="button" role="option" key={suggestion.place_id} onClick={() => void chooseLocation(suggestion)}>
                  <span className="shipping-location-suggestion-pin" aria-hidden="true">⌖</span><span><strong>{suggestion.name}</strong><small>{suggestion.area || suggestion.display_name}</small></span>
                </button>)}
              </div>}
            </div>
          </div>
          {(locating || busy) && <p className="shipping-location-modal-status">{locationMessage}</p>}
          {!locating && !busy && error && <p className="shipping-location-modal-status is-error">{error}</p>}
        </section>
      </div>}
    </section>
  );}
