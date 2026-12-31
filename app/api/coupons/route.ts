import { adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await adminDb().collection("coupons").where("isActive", "==", true).get();
  const now = Date.now();
  const coupons = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((coupon: any) => {
      const startsAt = coupon.startsAt ? Date.parse(coupon.startsAt) : NaN;
      const expiresAt = coupon.expiresAt ? Date.parse(coupon.expiresAt) : NaN;
      const limit = typeof coupon.usageLimit === "number" ? coupon.usageLimit : null;
      const used = Number(coupon.usedCount || 0) + Number(coupon.reservedCount || 0);
      return (!Number.isFinite(startsAt) || startsAt <= now) &&
        (!Number.isFinite(expiresAt) || expiresAt >= now) &&
        (limit === null || used < limit);
    })
    .map((coupon: any) => ({
      id: coupon.id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderPaise: Number(coupon.minOrderPaise || 0),
      maxDiscountPaise: coupon.maxDiscountPaise ?? null,
      usageLimit: coupon.usageLimit ?? null,
      expiresAt: coupon.expiresAt ?? null,
    }));
  return Response.json(coupons, {
    headers: { "Cache-Control": "no-store" },
  });
}
