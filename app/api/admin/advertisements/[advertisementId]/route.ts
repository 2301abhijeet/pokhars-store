import { FieldValue } from "firebase-admin/firestore";
import { adminDb, adminOrResponse, isResponse, jsonError } from "@/lib/firebase/admin";
import { isRecord } from "@/lib/firebase/admin-validation";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ advertisementId: string }> }) {
  const access = await adminOrResponse(request);
  if (isResponse(access)) return access;
  const { advertisementId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("Invalid JSON body.", 400); }
  if (!isRecord(body)) return jsonError("Advertisement details are required.", 400);
  const updates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
  if (body.imageUrl !== undefined) {
    if (typeof body.imageUrl !== "string" || !/^https:\/\/\S+$/i.test(body.imageUrl.trim()) || body.imageUrl.length > 2048) return jsonError("Upload a valid public ImageKit image first.", 400);
    updates.imageUrl = body.imageUrl.trim();
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return jsonError("Invalid advertisement status.", 400);
    updates.isActive = body.isActive;
  }
  if (body.sortOrder !== undefined) {
    if (!Number.isSafeInteger(body.sortOrder) || Number(body.sortOrder) < 0 || Number(body.sortOrder) > 999) return jsonError("Display order must be between 0 and 999.", 400);
    updates.sortOrder = Number(body.sortOrder);
  }
  const ref = adminDb().collection("homepageAdvertisements").doc(advertisementId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return jsonError("Advertisement not found.", 404);
  await ref.update(updates);
  return Response.json({ id: advertisementId });
}

export async function DELETE(request: Request, context: { params: Promise<{ advertisementId: string }> }) {
  const access = await adminOrResponse(request);
  if (isResponse(access)) return access;
  const { advertisementId } = await context.params;
  const ref = adminDb().collection("homepageAdvertisements").doc(advertisementId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return jsonError("Advertisement not found.", 404);
  await ref.delete();
  return Response.json({ id: advertisementId, deleted: true });
}
