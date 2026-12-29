export const runtime = "nodejs";

type PlaceResult = {
  id: string;
  name: string;
  displayName: string;
  area: string;
  postcode: string;
  lat: number;
  lon: number;
  score: number;
};

type GeoFeature = { properties?: {
  place_id?: string; name?: string; address_line1?: string; address_line2?: string;
  formatted?: string; street?: string; suburb?: string; district?: string; city?: string;
  state?: string; postcode?: string; country_code?: string; lat?: number; lon?: number;
} };

type PhotonFeature = { properties?: {
  osm_id?: number; name?: string; street?: string; district?: string; city?: string;
  county?: string; state?: string; countrycode?: string; postcode?: string;
}; geometry?: { coordinates?: [number, number] } };

type NominatimPlace = {
  place_id?: number; osm_id?: number; name?: string; display_name?: string;
  lat?: string; lon?: string;
  address?: {
    road?: string; neighbourhood?: string; suburb?: string; city_district?: string;
    district?: string; county?: string; city?: string; town?: string; village?: string;
    state?: string; postcode?: string; country_code?: string;
  };
};

const clean = (s: string) => s.toLocaleLowerCase("en-IN").replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (s: string) => clean(s).split(/\\s+/).filter(Boolean);

function relevance(query: string, name: string, address: string) {
  const q = clean(query);
  const n = clean(name);
  const a = clean(address);
  const full = `${n} ${a}`;
  const words = tokens(query);
  let score = 0;
  if (n === q) score += 100;
  if (n.startsWith(q)) score += 55;
  if (full.startsWith(q)) score += 40;
  if (full.includes(q)) score += 25;
  const matched = words.filter((word) => full.includes(word)).length;
  score += matched * 12;
  if (words.length && matched === words.length) score += 25;
  // Penalise results that only match one generic word from a multi-word query.
  if (words.length > 1 && matched < words.length) score -= (words.length - matched) * 18;
  return score;
}

function rank(query: string, places: PlaceResult[]) {
  return places
    .map((p) => ({ ...p, score: relevance(query, p.name, p.displayName) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(({ score: _score, ...place }) => place);
}

export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") || "").replace(/\\s+/g, " ").trim();
  if (query.length < 2 || query.length > 120) {
    return Response.json({ results: [] }, { headers: { "cache-control": "no-store" } });
  }

  const apiKey = process.env.GEOAPIFY_API_KEY;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const results: PlaceResult[] = [];
    const seen = new Set<string>();
    const add = (place: PlaceResult) => {
      const key = `${clean(place.name)}|${clean(place.displayName)}`;
      if (!seen.has(key)) { seen.add(key); results.push(place); }
    };

    const tasks: Promise<void>[] = [];

    // Geoapify autocomplete is the primary provider.
    if (apiKey) tasks.push((async () => {
      const endpoint = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
      endpoint.searchParams.set("text", query);
      endpoint.searchParams.set("filter", "countrycode:in");
      endpoint.searchParams.set("format", "geojson");
      endpoint.searchParams.set("limit", "20");
      endpoint.searchParams.set("lang", "en");
      endpoint.searchParams.set("apiKey", apiKey);
      const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { features?: GeoFeature[] };
      (data.features || []).forEach((feature, i) => {
        const p = feature.properties || {};
        if ((p.country_code || "").toLowerCase() !== "in" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return;
        const name = p.name || p.address_line1 || p.street || p.suburb || p.city || p.district || "Delivery location";
        const area = p.address_line2 || [p.suburb, p.district, p.city, p.state, "India"].filter(Boolean).join(", ");
        add({ id: p.place_id || `geoapify-${i}`, name, displayName: p.formatted || [p.address_line1, p.address_line2].filter(Boolean).join(", "), area, postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6), lat: p.lat as number, lon: p.lon as number, score: 0 });
      });
    })().catch(() => undefined));

    // Open map-data providers are used as complementary fallback, not as the only source.
    tasks.push((async () => {
      const endpoint = new URL("https://photon.komoot.io/api/");
      endpoint.searchParams.set("q", query);
      endpoint.searchParams.set("lang", "en");
      endpoint.searchParams.set("limit", "20");
      endpoint.searchParams.set("lat", "22.5");
      endpoint.searchParams.set("lon", "80");
      const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { features?: PhotonFeature[] };
      (data.features || []).forEach((f, i) => {
        const p = f.properties || {}; const c = f.geometry?.coordinates;
        if ((p.countrycode || "").toUpperCase() !== "IN" || !c) return;
        const name = p.name || p.district || p.city || p.county || "Delivery location";
        const area = [p.street, p.district, p.city || p.county, p.state, "India"].filter(Boolean).join(", ");
        add({ id: `photon-${p.osm_id || i}-${i}`, name, displayName: [p.name, area].filter(Boolean).join(", "), area, postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6), lat: c[1], lon: c[0], score: 0 });
      });
    })().catch(() => undefined));

    tasks.push((async () => {
      const endpoint = new URL("https://nominatim.openstreetmap.org/search");
      endpoint.searchParams.set("q", query);
      endpoint.searchParams.set("format", "jsonv2");
      endpoint.searchParams.set("addressdetails", "1");
      endpoint.searchParams.set("namedetails", "1");
      endpoint.searchParams.set("countrycodes", "in");
      endpoint.searchParams.set("limit", "20");
      const response = await fetch(endpoint, { signal: controller.signal, headers: { "User-Agent": "POKHARS-Store/1.0 (delivery location search)", Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as NominatimPlace[];
      data.forEach((p, i) => {
        const a = p.address || {};
        if ((a.country_code || "").toLowerCase() !== "in" || !Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lon))) return;
        const name = p.name || a.road || a.neighbourhood || a.suburb || a.city || a.town || a.village || a.county || "Delivery location";
        const area = [a.road, a.neighbourhood || a.suburb, a.city_district || a.district || a.county, a.city || a.town || a.village, a.state, "India"].filter(Boolean).join(", ");
        add({ id: `nominatim-${p.osm_id || p.place_id || i}`, name, displayName: p.display_name || [name, area].join(", "), area, postcode: (a.postcode || "").replace(/[^0-9]/g, "").slice(0, 6), lat: Number(p.lat), lon: Number(p.lon), score: 0 });
      });
    })().catch(() => undefined));

    await Promise.all(tasks);
    return Response.json({ results: rank(query, results), provider: "geoapify+open-map-fallback" }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ results: [], error: "Location search timed out. Please try again or enter your 6-digit PIN code." }, { status: 504, headers: { "cache-control": "no-store" } });
  } finally {
    clearTimeout(timeout);
  }
}
