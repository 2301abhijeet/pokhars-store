export const runtime = "nodejs";

type GoogleAddressComponent = { longText?: string; shortText?: string; types?: string[] };
type GooglePlaceDetails = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: GoogleAddressComponent[];
};

const noStore = { "cache-control": "no-store" };

function component(components: GoogleAddressComponent[] = [], type: string) {
  return components.find((item) => item.types?.includes(type))?.longText || "";
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") || "").replace(/\\s+/g, " ").trim();
  const placeId = (params.get("placeId") || "").trim();
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return Response.json({ results: [], error: "Google location search is not configured. Please enter your 6-digit PIN code." }, { status: 503, headers: noStore });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    // Fetch complete Place Details only after a customer selects a suggestion.
    if (placeId) {
      if (!/^[A-Za-z0-9_-]{5,200}$/.test(placeId)) {
        return Response.json({ error: "Invalid place selection." }, { status: 400, headers: noStore });
      }
      const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents",
        },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) {
        return Response.json({ error: "Could not retrieve this place. Please try another result or enter the PIN code." }, { status: response.status === 429 ? 429 : 502, headers: noStore });
      }
      const place = await response.json() as GooglePlaceDetails;
      const components = place.addressComponents || [];
      const postcode = component(components, "postal_code").replace(/[^0-9]/g, "").slice(0, 6);
      const city = component(components, "locality") || component(components, "postal_town") || component(components, "administrative_area_level_2");
      const state = component(components, "administrative_area_level_1");
      return Response.json({
        place: {
          id: place.id || placeId,
          name: place.displayName?.text || place.formattedAddress || "Delivery location",
          displayName: place.formattedAddress || place.displayName?.text || "",
          area: [city, state, "India"].filter(Boolean).join(", "),
          postcode,
          lat: place.location?.latitude ?? null,
          lon: place.location?.longitude ?? null,
        },
      }, { headers: noStore });
    }

    if (query.length < 2 || query.length > 120) {
      return Response.json({ results: [] }, { headers: noStore });
    }

    const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
      },
      body: JSON.stringify({
        input: query,
        includedRegionCodes: ["in"],
        languageCode: "en",
        includeQueryPredictions: false,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return Response.json({ results: [], error: "Google location search is temporarily unavailable. Please try again or enter your PIN code." }, { status: response.status === 429 ? 429 : 502, headers: noStore });
    }

    const data = await response.json() as {
      suggestions?: Array<{ placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
      } }>;
    };

    const results = (data.suggestions || []).flatMap((suggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction?.placeId) return [];
      const name = prediction.structuredFormat?.mainText?.text || prediction.text?.text || "Delivery location";
      const area = prediction.structuredFormat?.secondaryText?.text || "";
      return [{
        id: prediction.placeId,
        name,
        displayName: prediction.text?.text || [name, area].filter(Boolean).join(", "),
        area,
        postcode: "",
        lat: 0,
        lon: 0,
      }];
    });

    return Response.json({ results, provider: "google-places" }, { headers: noStore });
  } catch {
    return Response.json({ results: [], error: "Location search timed out. Please try again or enter your 6-digit PIN code." }, { status: 504, headers: noStore });
  } finally {
    clearTimeout(timeout);
  }
}
