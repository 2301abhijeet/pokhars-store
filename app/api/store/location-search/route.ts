export const runtime = "nodejs";

type GeoapifyFeature = {
  properties?: {
    place_id?: string;
    name?: string;
    address_line1?: string;
    address_line2?: string;
    formatted?: string;
    street?: string;
    suburb?: string;
    district?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country_code?: string;
    lat?: number;
    lon?: number;
  };
};

export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") || "").replace(/\\s+/g, " ").trim();
  if (query.length < 2 || query.length > 120) {
    return Response.json({ results: [] }, { headers: { "cache-control": "no-store" } });
  }

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) {
    return Response.json(
      { results: [], error: "Location search is not configured yet. Please enter your 6-digit PIN code." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const endpoint = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  endpoint.searchParams.set("text", query);
  endpoint.searchParams.set("filter", "countrycode:in");
  endpoint.searchParams.set("format", "geojson");
  endpoint.searchParams.set("limit", "10");
  endpoint.searchParams.set("lang", "en");
  endpoint.searchParams.set("apiKey", apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      return Response.json(
        { results: [], error: "Location search is temporarily unavailable. Please try again or enter your PIN code." },
        { status: response.status === 429 ? 429 : 502, headers: { "cache-control": "no-store" } },
      );
    }

    const data = await response.json() as { features?: GeoapifyFeature[] };
    const results = (data.features || []).flatMap((feature, index) => {
      const p = feature.properties || {};
      if ((p.country_code || "").toLowerCase() !== "in" ||
          !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return [];
      const name = p.name || p.address_line1 || p.street || p.suburb || p.city || p.district || "Delivery location";
      const area = p.address_line2 || [p.suburb, p.district, p.city, p.state, "India"].filter(Boolean).join(", ");
      return [{
        id: p.place_id || `geoapify-${index}`,
        name,
        displayName: p.formatted || [p.address_line1, p.address_line2].filter(Boolean).join(", "),
        area,
        postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6),
        lat: p.lat as number,
        lon: p.lon as number,
      }];
    });

    return Response.json({ results, provider: "geoapify" }, {
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return Response.json(
      { results: [], error: "Location search timed out. Please try again or enter your PIN code." },
      { status: 504, headers: { "cache-control": "no-store" } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
