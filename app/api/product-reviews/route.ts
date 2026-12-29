import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, adminStorageBucket, jsonError, verifySignedInUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

const allowedYouTube = (value: string) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"].includes(url.hostname);
  } catch { return false; }
};

export async function GET(request: Request) {
  try {
    const productSlug = new URL(request.url).searchParams.get("productSlug")?.trim();
    if (!productSlug) return jsonError("Product is required.", 400);
    const snapshot = await adminDb().collection("productReviews")
      .where("productSlug", "==", productSlug).limit(100).get();
    const reviews = snapshot.docs
      .map((doc) => {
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
      })
      .filter((review) => review.status === "approved")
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
      anonymous?: boolean; mediaPaths?: string[]; youtubeUrl?: string;
    };
    const productSlug = String(body.productSlug || "").trim().slice(0, 120);
    const rating = Number(body.rating);
    const content = String(body.content || "").trim();
    const displayName = String(body.displayName || "").trim().slice(0, 80);
    const anonymous = body.anonymous === true;
    const mediaPaths = Array.isArray(body.mediaPaths) ? body.mediaPaths.slice(0, 4).map(String) : [];
    const youtubeUrl = String(body.youtubeUrl || "").trim();

    if (!productSlug || !Number.isInteger(rating) || rating < 1 || rating > 5) return jsonError("Choose a product and a rating from 1 to 5 stars.", 400);
    if (content.length < 10 || content.length > 2000) return jsonError("Your review must be between 10 and 2,000 characters.", 400);
    if (!displayName) return jsonError("Enter a display name.", 400);
    if (!allowedYouTube(youtubeUrl)) return jsonError("Enter a valid YouTube video URL.", 400);
    if (mediaPaths.length > 4 || mediaPaths.some((path) => !path.startsWith(`product-review-media/${user.uid}/`))) {
      return jsonError("One or more uploaded files are not valid for this account.", 400);
    }

    const db = adminDb();
    const previous = await db.collection("productReviews")
      .where("userId", "==", user.uid).limit(100).get();
    if (previous.docs.some((doc) => doc.data().productSlug === productSlug)) return jsonError("You have already submitted a review for this product.", 409);

    const bucket = adminStorageBucket();
    const media: Array<{ url: string; type: "image" | "video" }> = [];
    for (const path of mediaPaths) {
      const file = bucket.file(path);
      const [exists] = await file.exists();
      if (!exists) return jsonError("An uploaded media file could not be found. Please upload it again.", 400);
      const [metadata] = await file.getMetadata();
      const contentType = String(metadata.contentType || "");
      const size = Number(metadata.size || 0);
      const validImage = ["image/jpeg", "image/png", "image/webp"].includes(contentType) && size <= 10 * 1024 * 1024;
      const validVideo = ["video/mp4", "video/webm", "video/quicktime"].includes(contentType) && size <= 50 * 1024 * 1024;
      if (!validImage && !validVideo) return jsonError("A media file has an unsupported format or size.", 400);
      const token = randomUUID();
      await file.setMetadata({ metadata: { firebaseStorageDownloadTokens: token } });
      const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
      media.push({ url, type: contentType.startsWith("video/") ? "video" : "image" });
    }

    const review = await db.collection("productReviews").add({
      productSlug,
      rating,
      content,
      userId: user.uid,
      email: user.email,
      displayName: anonymous ? "Anonymous customer" : displayName,
      anonymous,
      media,
      youtubeUrl: youtubeUrl || null,
      status: "pending",
      moderationNote: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ success: true, reviewId: review.id, status: "pending" }, { status: 201 });
  } catch {
    return jsonError("Your review could not be submitted right now. Please try again.", 503);
  }
}
