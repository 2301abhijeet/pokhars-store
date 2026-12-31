export const runtime = "nodejs";

type ReverseFeature = {
  properties?: {
    country_code?: string;
    postcode?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    city?: string;
    town?: string;
    village?: string;
    district?: string;
    state?: string;
    formatted?: string;
  };
};

function uniqueParts(parts: Array<string | undefined>) {
  const seen = new Set<string>();
  return parts.map((part) => (part || "").trim()).filter((part) => {
    if (!part) return false;
    const key = part.toLocaleLowerCase("en-IN");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return Response.json({ error: "Invalid location coordinates." }, { status: 400 });
  }
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Location detection is not configured. Please enter your PIN code." }, { status: 503 });
  }

  const endpoint = new URL("https://api.geoapify.com/v1/geocode/reverse");
  endpoint.searchParams.set("lat", String(lat));
  endpoint.searchParams.set("lon", String(lon));
  endpoint.searchParams.set("format", "geojson");
  endpoint.searchParams.set("apiKey", apiKey);

  try {
    const response = await fetch(endpoint, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error("Reverse geocoding failed");
    const data = await response.json() as { features?: ReverseFeature[] };
    const candidates = (data.features || [])
      .map((feature) => feature.properties)
      .filter((place) => (place?.country_code || "").toLowerCase() === "in" && !!place);
    const place = candidates.find((item) => /^[1-9][0-9]{5}$/.test((item?.postcode || "").replace(/[^0-9]/g, "").slice(0, 6))) || candidates[0];
    if (!place) return Response.json({ error: "We couldn't identify this address. Please enter your 6-digit PIN code." }, { status: 404 });

    const postcode = (place.postcode || "").replace(/[^0-9]/g, "").slice(0, 6);
    // Prefer the most precise available address parts, rather than only the city/district.
    const streetLine = uniqueParts([
      place.name,
      [place.housenumber, place.street].filter(Boolean).join(" "),
    ]).join(", ");
    const area = uniqueParts([
      streetLine,
      place.suburb,
      place.neighbourhood,
      place.quarter,
      place.village,
      place.town,
      place.city,
      place.district,
      place.state,
    ]).join(", ");
    // Keep the card readable: place/road + locality + city.
    // The PIN code is already displayed on its own line in the location card.
    const formatted = uniqueParts([
      streetLine,
      place.suburb || place.neighbourhood || place.quarter,
      place.village || place.town || place.city || place.district,
    ]).join(", ");

    if (!/^[1-9][0-9]{5}$/.test(postcode)) {
      return Response.json({ error: "Your location was found, but its PIN code isn't available. Please enter it manually.", area: area || place.formatted || "" }, { status: 404 });
    }
    const locality = uniqueParts([place.suburb, place.neighbourhood, place.quarter]).join(", ");
    const city = place.city || place.town || place.village || place.district || "";
    const addressLine1 = uniqueParts([streetLine]).join(", ");
    return Response.json({
      postcode,
      area: area || place.formatted || "",
      formatted: formatted || place.formatted || "",
      addressLine1,
      locality,
      city,
      state: place.state || "",
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "Couldn't resolve your location right now. Please try again or enter your PIN code." }, { status: 502 });
  }
}
