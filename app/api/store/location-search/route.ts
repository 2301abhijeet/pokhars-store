export const runtime = "nodejs";

type PhotonFeature = {
  properties?: {
    osm_id?: number;
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    postcode?: string;
  };
  geometry?: { coordinates?: [number, number] };
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim();
  if (query.length < 3 || query.length > 120) {
    return Response.json({ results: [] }, { headers: { "cache-control": "no-store" } });
  }

  try {
    const upstream = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lang=en&limit=20`,
      { headers: { Accept: "application/json", "User-Agent": "POKHARS-Store/1.0 (delivery location search)" }, next: { revalidate: 60 } },
    );
    if (!upstream.ok) throw new Error("Primary location search failed");
    const data = await upstream.json() as { features?: PhotonFeature[] };
    const results = (data.features || [])
      .filter((feature) => {
        const p = feature.properties || {};
        return (p.countrycode || "").toUpperCase() === "IN" && feature.geometry?.coordinates?.length === 2;
      })
      .map((feature, index) => {
        const p = feature.properties || {};
        const coordinates = feature.geometry!.coordinates!;
        const area = [p.street, p.district, p.city || p.county, p.state, "India"].filter(Boolean).join(", ");
        return {
          id: `photon-${p.osm_id || index}-${index}`,
          name: p.name || p.district || p.city || p.county || "Delivery location",
          displayName: [p.name, area].filter(Boolean).join(", "),
          area,
          postcode: (p.postcode || "").replace(/[^0-9]/g, "").slice(0, 6),
          lat: coordinates[1],
          lon: coordinates[0],
        };
      });
    return Response.json({ results }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { results: [], error: "Location search is temporarily unavailable. Please try a PIN code instead." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
