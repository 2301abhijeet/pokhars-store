import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, jsonError, requireAdmin } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) return jsonError("Admin access required.", 403);
    const status = new URL(request.url).searchParams.get("status") || "pending";
    if (!["pending", "approved", "rejected", "all"].includes(status)) return jsonError("Invalid review status.", 400);
    let query = adminDb().collection("productReviews").orderBy("createdAt", "desc").limit(100);
    if (status !== "all") query = query.where("status", "==", status) as typeof query;
    const snapshot = await query.get();
    return NextResponse.json({ reviews: snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) });
  } catch {
    return jsonError("Reviews could not be loaded.", 503);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) return jsonError("Admin access required.", 403);
    const body = await request.json() as { reviewId?: string; status?: string; moderationNote?: string };
    const reviewId = String(body.reviewId || "").trim();
    const status = String(body.status || "");
    if (!reviewId || !["approved", "rejected"].includes(status)) return jsonError("Choose a review and a valid moderation action.", 400);
    const ref = adminDb().collection("productReviews").doc(reviewId);
    const snapshot = await ref.get();
    if (!snapshot.exists) return jsonError("Review not found.", 404);
    await ref.update({ status, moderationNote: String(body.moderationNote || "").slice(0, 500), moderatedBy: admin.uid, moderatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true, status });
  } catch {
    return jsonError("The review could not be updated.", 503);
  }
}
