import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { adminStorageBucket, jsonError, verifySignedInUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

const allowedTypes = new Set([
  "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/webm", "video/quicktime",
]);

export async function POST(request: Request) {
  const user = await verifySignedInUser(request);
  if (!user || user.email_verified !== true) return jsonError("Sign in with a verified Google account before uploading review media.", 401);

  try {
    const body = await request.json() as { contentType?: string; size?: number; fileName?: string };
    const contentType = String(body.contentType || "").toLowerCase();
    const size = Number(body.size);
    if (!allowedTypes.has(contentType)) return jsonError("Upload a JPG, PNG, WebP photo or an MP4, WebM, MOV video.", 400);
    const maxSize = contentType.startsWith("video/") ? 80 * 1024 * 1024 : 15 * 1024 * 1024;
    if (!Number.isFinite(size) || size <= 0 || size > maxSize) return jsonError("This file is too large. Photos can be up to 15 MB and videos up to 80 MB.", 400);

    const extension = contentType === "image/jpeg" ? "jpg"
      : contentType === "image/png" ? "png"
      : contentType === "image/webp" ? "webp"
      : contentType === "video/mp4" ? "mp4"
      : contentType === "video/webm" ? "webm" : "mov";
    const objectPath = `product-review-media/${user.uid}/${randomUUID()}.${extension}`;
    const bucket = adminStorageBucket();
    const origin = request.headers.get("origin") || "";
    let originUrl: URL;
    try { originUrl = new URL(origin); } catch { return jsonError("Uploads are only available from the POKHAR’S staging storefront.", 403); }
    const allowedHost = originUrl.protocol === "https:" &&
      /^pokhars-store-[a-z0-9-]+-2301abhijeets-projects\.vercel\.app$/i.test(originUrl.hostname);
    if (!allowedHost) return jsonError("Uploads are only available from the POKHAR’S staging storefront.", 403);
    const [bucketMetadata] = await bucket.getMetadata();
    const currentCors = Array.isArray(bucketMetadata.cors) ? bucketMetadata.cors : [];
    const hasOrigin = currentCors.some((rule) => Array.isArray(rule.origin) && rule.origin.includes(origin) && Array.isArray(rule.method) && rule.method.includes("PUT"));
    if (!hasOrigin) {
      await bucket.setCorsConfiguration([...currentCors, {
        origin: [origin],
        method: ["PUT", "GET", "HEAD"],
        responseHeader: ["Content-Type", "x-goog-resumable"],
        maxAgeSeconds: 3600,
      }]);
    }
    const file = bucket.file(objectPath);
    const [uploadUrl] = await file.getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + 10 * 60 * 1000,
      contentType,
    });
    return NextResponse.json({ uploadUrl, objectPath, contentType });
  } catch {
    return jsonError("Review media upload is not available right now. Please try again later.", 503);
  }
}
