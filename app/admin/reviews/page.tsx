"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";
import { getFirebaseAuth } from "@/lib/firebase/client";

type ReviewMedia = { url: string; type: "image" | "video" };
type AdminReview = {
  id: string; productSlug: string; rating: number; content: string; email: string;
  displayName: string; anonymous: boolean; media?: ReviewMedia[]; youtubeUrl?: string | null;
  status: "pending" | "approved" | "rejected"; createdAt?: { _seconds?: number } | string;
};

export default function AdminReviewsPage() {
  const { user, loading, configured, signInWithGoogle, signOut } = useAuth();
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const current = getFirebaseAuth()?.currentUser;
    if (!current) return;
    setReady(false); setError("");
    try {
      const token = await current.getIdToken();
      const response = await fetch("/api/admin/product-reviews?status=" + status, { headers: { Authorization: "Bearer " + token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load reviews.");
      setReviews(data.reviews as AdminReview[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load reviews.");
    } finally { setReady(true); }
  }, [status]);

  useEffect(() => { if (user) void load(); }, [user, load]);

  async function moderate(reviewId: string, nextStatus: "approved" | "rejected") {
    const current = getFirebaseAuth()?.currentUser;
    if (!current) return;
    setBusyId(reviewId); setError("");
    try {
      const token = await current.getIdToken();
      const response = await fetch("/api/admin/product-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ reviewId, status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this review.");
      setReviews((items) => items.filter((item) => item.id !== reviewId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this review.");
    } finally { setBusyId(""); }
  }

  function dateLabel(value: AdminReview["createdAt"]) {
    const date = typeof value === "string" ? new Date(value) : value?._seconds ? new Date(value._seconds * 1000) : null;
    return date ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date) : "Date unavailable";
  }

  if (loading) return <main className="admin-review-page"><p>Checking admin access…</p></main>;
  if (!user) return <main className="admin-review-page"><section className="admin-review-login"><p className="section-kicker">POKHAR’S ADMIN</p><h1>Review moderation</h1><p>Sign in with your authorised admin Google account to review customer submissions.</p><button type="button" disabled={!configured} onClick={() => void signInWithGoogle()}>Continue with Google</button></section></main>;

  return <main className="admin-review-page">
    <header className="admin-review-header"><div><p className="section-kicker">POKHAR’S ADMIN</p><h1>Customer reviews</h1><p>Approve genuine feedback before it appears on the storefront.</p></div><div><Link href="/admin">← Admin dashboard</Link><button type="button" onClick={() => void signOut()}>Sign out</button></div></header>
    <nav className="admin-review-tabs">{(["pending","approved","rejected"] as const).map((item) => <button type="button" className={status === item ? "is-active" : ""} key={item} onClick={() => setStatus(item)}>{item[0].toUpperCase()+item.slice(1)}</button>)}</nav>
    {error && <p className="admin-review-error" role="alert">{error}</p>}
    {!ready ? <p>Loading submissions…</p> : reviews.length === 0 ? <p className="admin-review-empty">No {status} reviews right now.</p> : <div className="admin-review-list">{reviews.map((review) => <article className="admin-review-card" key={review.id}>
      <div className="admin-review-card-head"><div><strong>{review.anonymous ? "Anonymous customer" : review.displayName}</strong><span>{review.email}</span><small>{review.productSlug} · {dateLabel(review.createdAt)}</small></div><b>{review.rating}/5 ★</b></div>
      <p>{review.content}</p>
      {review.media?.length ? <div className="admin-review-media">{review.media.map((media,index) => media.type === "image" ? <a href={media.url} target="_blank" rel="noreferrer" key={media.url}><img src={media.url} alt={"Customer upload "+(index+1)} /></a> : <video controls src={media.url} key={media.url} />)}</div> : null}
      {review.youtubeUrl && <a href={review.youtubeUrl} target="_blank" rel="noreferrer">Open YouTube video ↗</a>}
      {status === "pending" && <div className="admin-review-actions"><button type="button" disabled={busyId===review.id} onClick={() => void moderate(review.id,"approved")}>Approve</button><button type="button" disabled={busyId===review.id} onClick={() => void moderate(review.id,"rejected")}>Reject</button></div>}
    </article>)}</div>}
    <button className="admin-review-refresh" type="button" onClick={() => void load()}>Refresh submissions</button>
  </main>;
}
