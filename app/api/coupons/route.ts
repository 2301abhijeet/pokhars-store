import { adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

type CouponRecord = {
  code?: unknown;
  imageUrl?: unknown;
  startsAt?: unknown;
  expiresAt?: unknown;
  usageLimit?: unknown;
  usedCount?: unknown;
  reservedCount?: unknown;
  discountType?: unknown;
  discountValue?: unknown;
  minOrderPaise?: unknown;
  maxDiscountPaise?: unknown;
};

function toFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export async function GET() {
  const snapshot = await adminDb().collection("coupons").where("isActive", "==", true).get();
  const now = Date.now();
  const coupons = snapshot.docs.flatMap((doc) => {
    const coupon = doc.data() as CouponRecord;
    const startsAt = typeof coupon.startsAt === "string" ? Date.parse(coupon.startsAt) : NaN;
    const expiresAt = typeof coupon.expiresAt === "string" ? Date.parse(coupon.expiresAt) : NaN;
    const usageLimit = typeof coupon.usageLimit === "number" ? coupon.usageLimit : null;
    const used = toFiniteNumber(coupon.usedCount) + toFiniteNumber(coupon.reservedCount);
    const valid = (!Number.isFinite(startsAt) || startsAt <= now) &&
      (!Number.isFinite(expiresAt) || expiresAt >= now) &&
      (usageLimit === null || used < usageLimit);
    if (!valid || typeof coupon.code !== "string" ||
        (coupon.discountType !== "percent" && coupon.discountType !== "fixed") ||
        typeof coupon.discountValue !== "number") return [];
    return [{
      id: doc.id,
      code: coupon.code,
      imageUrl: typeof coupon.imageUrl === "string" ? coupon.imageUrl : null,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderPaise: toFiniteNumber(coupon.minOrderPaise),
      maxDiscountPaise: typeof coupon.maxDiscountPaise === "number" ? coupon.maxDiscountPaise : null,
      usageLimit,
      expiresAt: typeof coupon.expiresAt === "string" ? coupon.expiresAt : null,
    }];
  });
  return Response.json(coupons, { headers: { "Cache-Control": "no-store" } });
}
