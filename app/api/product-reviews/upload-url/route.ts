import { createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, verifySignedInUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await verifySignedInUser(request);
  if (!user || user.email_verified !== true) {
    return jsonError("Sign in with a verified Google account before uploading review media.", 401);
  }

  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!publicKey || !privateKey || !urlEndpoint) {
    console.error("[product-review-media] ImageKit environment variables are not configured.");
    return jsonError("Review media uploads are temporarily unavailable. Please try again later.", 503);
  }

  const origin = request.headers.get("origin") || "";
  let originUrl: URL;
  try { originUrl = new URL(origin); } catch { return jsonError("Uploads are only available from the POKHAR’S staging storefront.", 403); }
  const hostname = originUrl.hostname.toLowerCase();
  const isProductionStorefront = hostname === "pokhars-store.vercel.app";
  const isVercelPreview = /^pokhars-store-[a-z0-9-]+-2301abhijeets-projects\.vercel\.app$/i.test(hostname);
  if (originUrl.protocol !== "https:" || (!isProductionStorefront && !isVercelPreview)) {
    return jsonError("Uploads are only available from an approved POKHAR’S storefront.", 403);
  }

  const token = randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 30 * 60;
  const signature = createHmac("sha1", privateKey).update(token + expire).digest("hex");
  return NextResponse.json({ token, expire, signature, publicKey, urlEndpoint });
}
