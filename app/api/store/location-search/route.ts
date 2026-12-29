export const runtime = "nodejs";

type PlaceResult = {
  id: string;
  name: string;
  displayName: string;
  area: string;
  postcode: string;
  lat: number;
  lon: number;
};

type PhotonFeature = {
  properties?: {
    osm_id?: number;
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    countrycode?: string;
    postcode?: string;
  };
  geometry?: { coordinates?: [number, number] };
};

type NominatimPlace = {
  place_id?: number;
  osm_id?: number;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city_district?: string;
    district?: string;
    county?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    postcode?: string;
    country?: string;
    country_code?: string;
  };
};

const headers = {
  Accept: "application/json",
  "User-Agent": "POKHARS-Store/1.0 (India delivery location autocomplete)",
};

function normalize(value: string) {
  return value.toLocaleLowerCase("en-IN").replace(/[^a-z0-9]+/g, " ").trim();
}

function validIndiaPlace(place: NominatimPlace) {
  return (place.address?.country_code || "").toLowerCase() === "in" &&
    Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lon));
}

function fromNominatim(place: NominatimPlace, index: number): PlaceResult {
  const a = place.address || {};
  const name = place.name || a.road || a.neighbourhood || a.suburb ||
    a.city || a.town || a.village || a.county || "Delivery location";
  const area = [
    a.road,
    a.neighbourhood || a.suburb,
    a.city_district || a.district || a.county,
    a.city || a.town || a.village,
    a.state,
    "India",
  ].filter(Boolean).join(", ");
  return {
    id: `nominatim-${place.osm_id || place.place_id || index}`,
    name,
    displayName: place.display_name || [name, area].filter(Boolean).join(", "),
    area,
    postcode: (a.postcode || "").replace(/[^0-9]/g, "").slice(0, 6),
    lat: Number(place.lat),
    lon: Number(place.lon),
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").replace(/\s+/g, " ").trim();
  if (query.length < 2 || query.length > 120) {
    return Response.json({ results: [] }, { headers: { "cache-control": "no-store" } });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const results: PlaceResult[] = [];
    const seen = new Set<string>();

    const add = (place: PlaceResult) => {
      const key = `${normalize(place.name)}|${normalize(place.area)}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push(place);
      }
    };

    // Photon gives fast fuzzy matches. Keep the query unrestricted within India.
    try {
      const photonUrl = new URL("https://photon.komoot.io/api/");
      photonUrl.searchParams.set("q", query);
      photonUrl.searchParams.set("lang", "en");
      photonUrl.searchParams.set("limit", "30");
      photonUrl.searchParams.set("lat", "22.5");
      photonUrl.searchParams.set("lon", "80.0");
      const response = await fetch(photonUrl, {
        headers,
        signal: controller.signal,
        next: { revalidate: 60 },
      });
      if (response.ok) {
        const data = await response.json() as { features?: PhotonFeature[] };
        (data.features || []).forEach((feature, index) => {
          const p = feature.properties || {};
          const coords = feature.geometry?.coordinates;
          if ((p.countrycode || "").toUpperCase() !== "IN" || !coords) return;
          const area = [p.street, p.district, p.city || p.county, p.state, "India"].filter(Boolean).join(", ");
          add({
            id: `photon-${p.osm_id || index}-${index}`,
            name: p.name || p.district || p.city || p.county || "Delivery location",
            displayName: [p.name, area].filter(Boolean).join(", "),
            area,
            postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6),
            lat: coords[1],
            lon: coords[0],
          });
        });
      }
    } catch {
      // Continue to the second provider if Photon is temporarily unavailable.
    }

    // Nominatim adds address-level and landmark matches that Photon can miss.
    // If the user is still typing a partial final word, also search the stable prefix.
    const terms = [query];
    const words = query.split(" ");
    if (words.length > 1 && words[words.length - 1].length <= 5) {
      const prefix = words.slice(0, -1).join(" ");
      if (prefix.length >= 2) terms.push(prefix);
    }

    for (const term of terms) {
      if (results.length >= 18) break;
      try {
        const searchUrl = new URL("https://nominatim.openstreetmap.org/search");
        searchUrl.searchParams.set("q", term);
        searchUrl.searchParams.set("format", "jsonv2");
        searchUrl.searchParams.set("addressdetails", "1");
        searchUrl.searchParams.set("namedetails", "1");
        searchUrl.searchParams.set("countrycodes", "in");
        searchUrl.searchParams.set("limit", "15");
        const response = await fetch(searchUrl, {
          headers,
          signal: controller.signal,
          next: { revalidate: 60 },
        });
        if (!response.ok) continue;
        const data = await response.json() as NominatimPlace[];
        data.filter(validIndiaPlace).forEach((place, index) => add(fromNominatim(place, index)));
      } catch {
        // Keep any results already returned by Photon or the other query.
      }
    }

    return Response.json(
      { results: results.slice(0, 25), provider: "india-place-search" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json(
      { results: [], error: "Location search is temporarily unavailable. Please try again or enter the 6-digit PIN code." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
