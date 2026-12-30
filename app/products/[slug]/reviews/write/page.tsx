"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { subscribeToPublishedProducts } from "@/lib/firebase/catalogue";
import type { Product } from "@/lib/products";

type UploadedMedia = { fileId: string; file: File; preview: string; progress: number };

const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_VIDEO_SECONDS = 60;

const allowedMime = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"]);

export default function WriteProductReviewPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const [step, setStep] = useState(0);
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [files, setFiles] = useState<UploadedMedia[]>([]);
  const [selectedPreview, setSelectedPreview] = useState<UploadedMedia | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    if (user?.email) setEmail(user.email);
    if (user?.displayName && !displayName) setDisplayName(user.displayName);
  }, [user, displayName]);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToPublishedProducts((items) => {
      if (active) setProduct(items.find((item) => item.slug === slug || item.id === slug) ?? null);
    }, () => undefined);
    return () => { active = false; unsubscribe(); };
  }, [slug]);

  useEffect(() => () => previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    const incoming = Array.from(list);
    if (files.length + incoming.length > 4) { setError("You can add up to 4 photos or videos in total."); return; }
    const valid: File[] = [];
    for (const file of incoming) {
      const isVideo = file.type.startsWith("video/");
      const max = isVideo ? MAX_VIDEO_SIZE : MAX_PHOTO_SIZE;
      if (!allowedMime.has(file.type)) { setError("Use JPG, PNG or WebP photos, or MP4, WebM or MOV videos."); continue; }
      if (file.size > max) { setError(isVideo ? "Each video must be 50 MB or smaller." : "Each photo must be 10 MB or smaller."); continue; }
      if (isVideo) {
        const duration = await new Promise<number>((resolve) => {
          const url = URL.createObjectURL(file); const video = document.createElement("video"); video.preload = "metadata";
          video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(video.duration); };
          video.onerror = () => { URL.revokeObjectURL(url); resolve(Number.POSITIVE_INFINITY); }; video.src = url;
        });
        if (!Number.isFinite(duration) || duration > MAX_VIDEO_SECONDS) { setError("Each video must be 60 seconds or shorter."); continue; }
      }
      valid.push(file);
    }
    setFiles((current) => [...current, ...valid.map((file) => { const preview = URL.createObjectURL(file); previewUrlsRef.current.push(preview); return { file, fileId: "", preview, progress: 0 }; })]);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadFile(file: File, onProgress: (value: number) => void) {
    const auth = getFirebaseAuth()?.currentUser;
    if (!auth) throw new Error("Please sign in again before uploading.");
    const token = await auth.getIdToken();
    const signed = await fetch("/api/product-reviews/upload-url", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    });
    const authData = await signed.json();
    if (!signed.ok) throw new Error(authData.error || "Could not prepare your media upload.");
    const form = new FormData();
    form.append("file", file);
    form.append("fileName", file.name);
    form.append("folder", "/product-review-media/" + auth.uid);
    form.append("publicKey", authData.publicKey);
    form.append("signature", authData.signature);
    form.append("token", authData.token);
    form.append("expire", String(authData.expire));
    return new Promise<string>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "https://upload.imagekit.io/api/v1/files/upload");
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
      xhr.onload = () => {
        let data: { fileId?: string; message?: string; error?: { message?: string } };
        try { data = JSON.parse(xhr.responseText); } catch { reject(new Error("ImageKit returned an unreadable upload response.")); return; }
        if (xhr.status >= 200 && xhr.status < 300 && data.fileId) resolve(data.fileId);
        else reject(new Error(data.error?.message || data.message || `ImageKit upload failed (HTTP ${xhr.status}). Please try again.`));
      };
      xhr.onerror = () => reject(new Error("Upload connection failed. Please check your internet and try again."));
      xhr.send(form);
    });
  }

  async function nextFromAbout() {
    setError("");
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Review sign-in is not configured on this deployment.");
      return;
    }
    try {
      if (!auth.currentUser) await signInWithGoogle();
      const verifiedUser = getFirebaseAuth()?.currentUser;
      if (!verifiedUser?.email || !verifiedUser.emailVerified) {
        setError("Please use a Google account with a verified email address.");
        return;
      }
      if (verifiedUser.email.toLowerCase() !== email.trim().toLowerCase()) {
        setError("Please enter the same email address as your verified Google account.");
        return;
      }
      setEmail(verifiedUser.email);
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in could not be completed.");
    }
  }

  async function submitReview() {
    setBusy(true);
    setError("");
    try {
      const authUser = getFirebaseAuth()?.currentUser;
      if (!authUser || !authUser.emailVerified) throw new Error("Your verified Google sign-in has expired. Please go back and sign in again.");
      const token = await authUser.getIdToken();
      const mediaFileIds: string[] = [];
      for (const item of files) {
        const fileId = await uploadFile(item.file, (progress) => {
          setFiles((current) => current.map((entry) => entry.preview === item.preview ? { ...entry, progress } : entry));
        });
        mediaFileIds.push(fileId);
      }

      const response = await fetch("/api/product-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({
          productSlug: slug,
          rating,
          content,
          displayName,
          anonymous,
          mediaFileIds,
          youtubeUrl: youtubeUrl.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your review could not be submitted.");
      setStep(4);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your review could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const productTitle = product?.name || decodeURIComponent(slug).replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <main className="write-review-page">
      <div className="write-review-backdrop" />
      <section className="write-review-dialog" role="dialog" aria-modal="true" aria-labelledby="write-review-title">
        <Link className="write-review-close" href={"/products/" + encodeURIComponent(slug)} aria-label="Close review form">×</Link>

        {step === 0 && <>
          <h1 id="write-review-title">How would you rate this product?</h1>
          <p className="write-review-subtitle">We would love it if you would share a bit about your experience.</p>
          {product?.imageUrl && <img className="write-review-product-image" src={product.imageUrl} alt={productTitle} />}
          <h2 className="write-review-product-title">{productTitle}</h2>
          <div className="write-review-stars" role="radiogroup" aria-label="Product rating">
            {[1,2,3,4,5].map((value) => <button type="button" role="radio" aria-checked={rating === value} aria-label={value + " stars"} className={value <= rating ? "is-selected" : ""} key={value} onClick={() => setRating(value)}><svg viewBox="0 0 24 24" aria-hidden="true" className="write-review-star-icon"><path d="m12 2.7 2.86 5.8 6.4.93-4.63 4.51 1.09 6.38L12 17.31l-5.72 3.01 1.09-6.38L2.74 9.43l6.4-.93L12 2.7Z" /></svg></button>)}
          </div>
          <div className="write-review-star-labels"><span>Poor</span><span>Great</span></div>
          <button className="write-review-primary write-review-rating-next" type="button" disabled={!rating} onClick={() => setStep(1)}>Next</button>
        </>}

        {step === 1 && <>
          <h1 id="write-review-title">{productTitle}</h1>
          <div className="write-review-selected-rating">{"★".repeat(rating)}{"☆".repeat(5-rating)}</div>
          <label className="write-review-label" htmlFor="review-content">Review content (Required)</label>
          <textarea id="review-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={2000} placeholder="Tell us what you liked or what we could do better…" />
          <div className="write-review-character-count">{content.length}/2000 characters · Minimum 10</div>
          <div className="write-review-footer-actions"><button type="button" className="write-review-back-button" onClick={() => setStep(0)}>← Back</button><button type="button" className="write-review-primary" disabled={content.trim().length < 10} onClick={() => setStep(2)}>Next</button></div>
        </>}

        {step === 2 && <>
          <h1 id="write-review-title">About you</h1>
          <p className="write-review-subtitle">Please tell us more about you.</p>
          <label className="write-review-label" htmlFor="review-email">Email address (Required)</label>
          <input id="review-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} readOnly={Boolean(user?.email)} placeholder="you@example.com" />
          <small className="write-review-help">We use your verified email to keep reviews authentic. It will not be shown publicly.</small>
          <label className="write-review-label" htmlFor="review-display-name">Display name (Required)</label>
          <input id="review-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} placeholder="Your name" />
          <small className="write-review-help">This is the name shown with your review.</small>
          <label className="write-review-anonymous"><input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} /> Post review as anonymous</label>
          <div className="write-review-footer-actions"><button type="button" className="write-review-back-button" onClick={() => setStep(1)}>← Back</button><button type="button" className="write-review-primary" disabled={!/^\S+@\S+\.\S+$/.test(email.trim()) || !displayName.trim()} onClick={() => void nextFromAbout()}>Next</button></div>
        </>}

        {step === 3 && <>
          <h1 id="write-review-title">Share a picture or video</h1>
          <p className="write-review-subtitle">Upload a photo or video to support your review.</p>
          <button className="write-review-upload-zone" type="button" onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
            <span className="write-review-upload-icon">↥</span><strong>Click to upload</strong> or drag and drop
            <small>Up to 4 files · Photos: JPG, PNG or WebP (10 MB max each) · Videos: MP4, WebM or MOV (50 MB max, 60 seconds max)</small>
          </button>
          <input ref={inputRef} className="write-review-file-input" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" multiple onChange={(event) => addFiles(event.target.files)} />
          {files.length > 0 && <div className="write-review-file-list">{files.map((item,index) => <article className="write-review-media-card" key={item.preview}>
            <button className="write-review-media-preview" type="button" onClick={() => setSelectedPreview(item)} aria-label={"View full " + (item.file.type.startsWith("image/") ? "image: " : "video: ") + item.file.name}>
              {item.file.type.startsWith("image/") ? <img src={item.preview} alt={item.file.name} /> : <><video src={item.preview} muted playsInline preload="metadata" /><span className="write-review-video-badge">VIDEO</span><span className="write-review-video-play">▶</span></>}
            </button>
            <button className="write-review-media-remove" type="button" aria-label={"Remove " + item.file.name} onClick={() => setFiles((current) => current.filter((_,i) => i !== index))}>×</button>
            <div className="write-review-media-info">
              <span className="write-review-file-name" title={item.file.name}>{item.file.name}</span>
              <span className="write-review-file-status">{(item.file.size / (1024 * 1024)).toFixed(2)} MB · {item.progress >= 100 ? "Uploaded" : item.progress > 0 ? item.progress + "% uploaded" : "Ready to upload"}</span>
              <progress max="100" value={item.progress} aria-label={"Upload progress for " + item.file.name} />
            </div>
          </article>)}</div>}
          {selectedPreview && <div className="write-review-preview-backdrop" role="presentation" onClick={() => setSelectedPreview(null)}>
            <div className="write-review-preview-dialog" role="dialog" aria-modal="true" aria-label={"Media preview: " + selectedPreview.file.name} onClick={(event) => event.stopPropagation()}>
              <button className="write-review-preview-close" type="button" onClick={() => setSelectedPreview(null)} aria-label="Close preview">×</button>
              {selectedPreview.file.type.startsWith("image/") ? <img className="write-review-preview-full-image" src={selectedPreview.preview} alt={selectedPreview.file.name} /> : <video className="write-review-preview-full-video" src={selectedPreview.preview} controls autoPlay playsInline />}
              <p>{selectedPreview.file.name} · {(selectedPreview.file.size / (1024 * 1024)).toFixed(2)} MB</p>
            </div>
          </div>}
          <label className="write-review-label" htmlFor="review-youtube">YouTube URL (Optional)</label>
          <input id="review-youtube" type="url" value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="Paste your YouTube URL here" />
          <div className="write-review-footer-actions"><button type="button" className="write-review-back-button" onClick={() => setStep(2)}>← Back</button><button type="button" className="write-review-primary" disabled={busy} onClick={() => void submitReview()}>{busy ? "Uploading…" : "Submit Review"}</button></div>
        </>}

        {step === 4 && <>
          <div className="write-review-thanks-mark">✓</div>
          <h1 id="write-review-title">Thanks for your review!</h1>
          <p className="write-review-subtitle">Your review has been received and is awaiting moderation.</p>
          <p className="write-review-thanks-copy">We use verified customer accounts to keep feedback authentic. Once approved, your review will appear on the product page.</p>
          <button className="write-review-primary write-review-close-success" type="button" onClick={() => router.push("/products/" + encodeURIComponent(slug))}>Close</button>
        </>}
        {error && <p className="write-review-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
