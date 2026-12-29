import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { adminDb, jsonError, verifySignedInUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

const allowedYouTube = (value: string) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"].includes(url.hostname);
  } catch { return false; }
};

async function getImageKitFile(fileId: string) {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) throw new Error("ImageKit is not configured.");
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}/details`, {
    headers: { Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[product-reviews] ImageKit file-details verification failed:", {
      status: response.status,
      response: detail.slice(0, 500),
    });
    throw new Error("Uploaded media could not be verified.");
  }
  return response.json() as Promise<{ fileId: string; filePath: string; url: string; fileType: string; size: number; name?: string }>;
}

export async function GET(request: Request) {
  try {
    const productSlug = new URL(request.url).searchParams.get("productSlug")?.trim();
    if (!productSlug) return jsonError("Product is required.", 400);
    const snapshot = await adminDb().collection("productReviews").where("productSlug", "==", productSlug).limit(100).get();
    const reviews = snapshot.docs.map((doc) => {
      const data = doc.data();
      const createdAt = data.createdAt?.toDate?.();
      return {
        id: doc.id,
        rating: Number(data.rating) || 0,
        content: String(data.content || ""),
        displayName: String(data.displayName || "Customer"),
        anonymous: data.anonymous === true,
        media: Array.isArray(data.media) ? data.media : [],
        createdAt: createdAt instanceof Date ? createdAt.toISOString() : null,
        status: String(data.status || "pending"),
        helpfulCount: Number(data.helpfulCount) || 0,
      };
    }).filter((review) => review.status === "approved")
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      .map(({ status: _status, ...review }) => review);
    return NextResponse.json({ reviews });
  } catch {
    return jsonError("Customer reviews could not be loaded.", 503);
  }
}

export async function POST(request: Request) {
  const user = await verifySignedInUser(request);
  if (!user || user.email_verified !== true || !user.email) {
    return jsonError("Please sign in with a verified Google account to submit your review.", 401);
  }

  try {
    const body = await request.json() as {
      productSlug?: string; rating?: number; content?: string; displayName?: string;
      anonymous?: boolean; mediaFileIds?: string[]; youtubeUrl?: string;
    };
    const productSlug = String(body.productSlug || "").trim().slice(0, 120);
    const rating = Number(body.rating);
    const content = String(body.content || "").trim();
    const displayName = String(body.displayName || "").trim().slice(0, 80);
    const anonymous = body.anonymous === true;
    const mediaFileIds = Array.isArray(body.mediaFileIds) ? body.mediaFileIds.slice(0, 4).map(String) : [];
    const youtubeUrl = String(body.youtubeUrl || "").trim();

    if (!productSlug || !Number.isInteger(rating) || rating < 1 || rating > 5) return jsonError("Choose a product and a rating from 1 to 5 stars.", 400);
    if (content.length < 10 || content.length > 2000) return jsonError("Your review must be between 10 and 2,000 characters.", 400);
    if (!displayName) return jsonError("Enter a display name.", 400);
    if (!allowedYouTube(youtubeUrl)) return jsonError("Enter a valid YouTube video URL.", 400);
    if (mediaFileIds.length > 4 || mediaFileIds.some((id) => !/^[a-zA-Z0-9_-]{8,}$/.test(id))) {
      return jsonError("One or more uploaded files are not valid for this account.", 400);
    }

    const db = adminDb();
    const previous = await db.collection("productReviews").where("userId", "==", user.uid).limit(100).get();
    if (previous.docs.some((doc) => doc.data().productSlug === productSlug)) return jsonError("You have already submitted a review for this product.", 409);

    const media: Array<{ url: string; type: "image" | "video" }> = [];
    for (const fileId of mediaFileIds) {
      const file = await getImageKitFile(fileId);
      if (!file.filePath.startsWith(`/product-review-media/${user.uid}/`) || !file.url || !Number.isFinite(file.size)) {
        return jsonError("An uploaded media file does not belong to your account.", 400);
      }
      const extension = (file.name || file.filePath).split(".").pop()?.toLowerCase() || "";
      const image = ["jpg", "jpeg", "png", "webp"].includes(extension) && file.fileType === "image" && file.size <= 10 * 1024 * 1024;
      const video = ["mp4", "webm", "mov"].includes(extension) && file.fileType !== "image" && file.size <= 50 * 1024 * 1024;
      if (!image && !video) return jsonError("A media file has an unsupported format or size.", 400);
      media.push({ url: file.url, type: video ? "video" : "image" });
    }

    const review = await db.collection("productReviews").add({
      productSlug, rating, content, userId: user.uid, email: user.email,
      displayName: anonymous ? "Anonymous customer" : displayName,
      anonymous, media, youtubeUrl: youtubeUrl || null, status: "pending",
      moderationNote: null, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ success: true, reviewId: review.id, status: "pending" }, { status: 201 });
  } catch (error) {
    console.error("[product-reviews] Review submission failed:", error);
    return jsonError("Your review could not be submitted right now. Please try again.", 503);
  }
}
