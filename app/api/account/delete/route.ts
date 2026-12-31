import { FieldValue } from "firebase-admin/firestore";
import { adminDb, deleteAdminAuthUser, jsonError, verifySignedInUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

const allowedReasons = new Set([
  "I don't want to use POKHAR’S anymore",
  "I'm using a different account",
  "I'm worried about my privacy",
  "You are sending me too many emails/notifications",
  "This app is not working properly",
  "Other",
]);

export async function POST(request: Request) {
  const user = await verifySignedInUser(request);
  if (!user) return jsonError("Please sign in again to delete your account.", 401);

  let body: { reason?: unknown; feedback?: unknown };
  try { body = await request.json(); } catch { return jsonError("Invalid deletion request.", 400); }
  const reason = typeof body.reason === "string" ? body.reason : "";
  const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 1000) : "";
  if (!allowedReasons.has(reason)) return jsonError("Choose a reason before deleting your account.", 400);

  try {
    const db = adminDb();

    // Keep the feedback anonymous: no UID, email, name, or address is stored with it.
    await db.collection("accountDeletionFeedback").add({
      reason,
      feedback,
      createdAt: FieldValue.serverTimestamp(),
    });

    // Orders are retained for tax, payment, fraud and accounting obligations,
    // but direct customer identifiers and delivery details are removed.
    const orders = await db.collection("orders").where("userId", "==", user.uid).get();
    for (let index = 0; index < orders.docs.length; index += 400) {
      const batch = db.batch();
      orders.docs.slice(index, index + 400).forEach((order) => {
        batch.update(order.ref, {
          userId: FieldValue.delete(),
          customerEmail: FieldValue.delete(),
          shippingAddress: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      });
      await batch.commit();
    }

    // Remove the customer's own reviews and any pending checkout references.
    const reviews = await db.collection("productReviews").where("userId", "==", user.uid).get();
    for (let index = 0; index < reviews.docs.length; index += 400) {
      const batch = db.batch();
      reviews.docs.slice(index, index + 400).forEach((review) => batch.delete(review.ref));
      await batch.commit();
    }

    const checkoutRequests = await db.collection("checkoutRequests").where("uid", "==", user.uid).get();
    for (let index = 0; index < checkoutRequests.docs.length; index += 400) {
      const batch = db.batch();
      checkoutRequests.docs.slice(index, index + 400).forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }

    // Recursively remove the profile and its private subcollections (addresses/cart).
    const profileRef = db.collection("users").doc(user.uid);
    await db.recursiveDelete(profileRef);

    // Revoke/delete the Firebase Authentication identity last, after data cleanup.
    await deleteAdminAuthUser(user.uid);

    return Response.json({ success: true });
  } catch (error) {
    console.error("[account-delete] Account deletion failed:", error);
    return jsonError("We could not complete account deletion. Please contact officialpokhars@gmail.com for help.", 503);
  }
}
