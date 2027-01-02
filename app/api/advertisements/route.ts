import { adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET() {
  try {
    const snapshot = await adminDb().collection("homepageAdvertisements").where("isActive", "==", true).get();
    const advertisements = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
          sortOrder: Number(data.sortOrder ?? 0),
        };
      })
      .filter((item) => /^https:\/\/\S+$/i.test(item.imageUrl))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return Response.json(advertisements, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return Response.json([], { headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
