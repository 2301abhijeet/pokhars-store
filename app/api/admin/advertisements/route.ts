import { FieldValue } from "firebase-admin/firestore";
import { adminDb, adminOrResponse, isResponse, jsonError } from "@/lib/firebase/admin";
import { isRecord } from "@/lib/firebase/admin-validation";

export const runtime = "nodejs";

function validateAdvertisement(body: unknown): string | null {
  if (!isRecord(body)) return "Advertisement details are required.";
  if (typeof body.imageUrl !== "string" || !/^https:\/\/\S+$/i.test(body.imageUrl.trim())) return "Upload an advertisement image to ImageKit first.";
  if (body.imageUrl.length > 2048) return "The image URL is too long.";
  if (typeof body.isActive !== "boolean") return "Choose whether the advertisement is active.";
  if (body.sortOrder !== undefined && (!Number.isSafeInteger(body.sortOrder) || Number(body.sortOrder) < 0 || Number(body.sortOrder) > 999)) return "Display order must be between 0 and 999.";
  return null;
}

export async function GET(request: Request) {
  const access = await adminOrResponse(request);
  if (isResponse(access)) return access;
  const snapshot = await adminDb().collection("homepageAdvertisements").get();
  const advertisements = snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
        isActive: data.isActive === true,
        sortOrder: Number(data.sortOrder ?? 0),
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return Response.json(advertisements);
}

export async function POST(request: Request) {
  const access = await adminOrResponse(request);
  if (isResponse(access)) return access;
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("Invalid JSON body.", 400); }
  const problem = validateAdvertisement(body);
  if (problem) return jsonError(problem, 400);
  if (!isRecord(body)) return jsonError("Advertisement details are required.", 400);
  const ref = adminDb().collection("homepageAdvertisements").doc();
  await ref.set({
    imageUrl: (body.imageUrl as string).trim(),
    isActive: body.isActive,
    sortOrder: Number(body.sortOrder ?? 0),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return Response.json({ id: ref.id }, { status: 201 });
}
