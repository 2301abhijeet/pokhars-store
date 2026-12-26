import { jsonError } from "@/lib/firebase/admin";
import { getShippingSettings, quoteShipping } from "@/lib/firebase/shipping";
import { getShiprocketServiceabilityQuote } from "@/lib/shipping/shiprocket";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const settings = await getShippingSettings();
    const url = new URL(request.url);
    const pincode = url.searchParams.get("pincode");
    if (!pincode) {
      return Response.json({
        configured: settings.enabled && settings.zones.length > 0,
        policyNote: settings.policyNote,
        handlingMinDays: settings.handlingMinDays,
        handlingMaxDays: settings.handlingMaxDays,
        message: settings.enabled
          ? "Enter your PIN code to check delivery availability and charges."
          : "Delivery information is being configured.",
      }, { headers: { "cache-control": "no-store" } });
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode)) return jsonError("Enter a valid 6-digit Indian PIN code.", 400);
    const subtotal = Number(url.searchParams.get("subtotalPaise") ?? 0);
    if (!Number.isSafeInteger(subtotal) || subtotal < 0 || subtotal > 100_000_000) return jsonError("Invalid cart subtotal.", 400);
    const weightRaw = url.searchParams.get("weightGrams");
    // Admin delivery zones are the source of truth for storefront PIN-code availability.
    // A PIN outside the configured zones must never appear serviceable just because
    // a courier API happens to return a positive result.
    const zoneQuote = quoteShipping(settings, pincode, subtotal);
    if (!zoneQuote.serviceable) {
      return Response.json(zoneQuote, { headers: { "cache-control": "no-store" } });
    }

    // Use live courier pricing only after the PIN has passed the Admin delivery-zone check.
    // If Shiprocket has no quote (or reports no courier), retain the Admin zone result.
    if (weightRaw !== null) {
      const weightGrams = Number(weightRaw);
      if (!Number.isSafeInteger(weightGrams) || weightGrams < 1 || weightGrams > 100_000) return jsonError("Invalid parcel weight.", 400);
      const liveQuote = await getShiprocketServiceabilityQuote({
        deliveryPostcode: pincode,
        itemWeightGrams: weightGrams,
        declaredValuePaise: subtotal,
      });
      if (liveQuote?.serviceable) {
        return Response.json(liveQuote, { headers: { "cache-control": "no-store" } });
      }
    }
    return Response.json(zoneQuote, { headers: { "cache-control": "no-store" } });
  } catch {
    return jsonError("Delivery availability could not be checked right now.", 503);
  }
}
