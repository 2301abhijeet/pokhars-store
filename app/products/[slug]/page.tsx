"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AccountMenu } from "@/components/auth/account-menu";
import { ShippingChecker } from "@/components/store/shipping-checker";
import { CommunityMediaGallery } from "@/components/store/community-media-gallery";
import { useAuth } from "@/components/auth/auth-provider";
import { mergeGuestCartIntoCloud, saveCloudCartItem, subscribeToCloudCart } from "@/lib/firebase/cart";
import type { CartQuantities } from "@/lib/firebase/cart";
import { subscribeToPublishedProducts } from "@/lib/firebase/catalogue";
import type { Product } from "@/lib/products";

const isDemoCatalogueMode = process.env.NEXT_PUBLIC_CATALOGUE_DEMO_MODE === "true";

type ReviewCard = { id?: string; initials: string; quote: string; detail: string; stars: number; displayName?: string; createdAt?: string | null; media?: Array<{ url: string; type: "image" | "video" }>; helpfulCount?: number };
type LiveProductReview = ReviewCard & { id: string; displayName: string; createdAt?: string | null; media?: Array<{ url: string; type: "image" | "video" }> };

const sampleReviews: ReviewCard[] = [
  { initials: "AS", quote: "Light, crunchy and full of flavour. A lovely snack to keep around for tea time.", detail: "Flavour and crunch", stars: 5 },
  { initials: "RK", quote: "The seasoning feels balanced, and the makhana has a satisfying crunch.", detail: "Taste and texture", stars: 5 },
  { initials: "MP", quote: "A thoughtful snack option. I would love to try the other flavours too.", detail: "Overall experience", stars: 4 },
  { initials: "NK", quote: "A nice little snack for the evening. The crunch makes every bite enjoyable.", detail: "Everyday snacking", stars: 5 },
  { initials: "PS", quote: "Loved the flavour and the light texture. It feels different from regular snacks.", detail: "Flavour experience", stars: 5 },
  { initials: "AM", quote: "A cheerful addition to tea time. I would be happy to explore more flavours.", detail: "Tea-time snack", stars: 4 },
  { initials: "SG", quote: "Crispy, tasty and easy to enjoy whenever a small snack craving hits.", detail: "Crunch and taste", stars: 5 },
  { initials: "VR", quote: "The packaging looks lovely, and the makhana makes a satisfying crunchy snack.", detail: "Packaging and product", stars: 5 },
];

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

function readGuestCart(): CartQuantities {
  try {
    const raw = window.localStorage.getItem("pokhars-cart-v1");
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const safe: CartQuantities = {};
    for (const [id, quantity] of Object.entries(parsed)) {
      if (Number.isInteger(quantity) && (quantity as number) > 0) safe[id] = Math.min(Number(quantity), 20);
    }
    return safe;
  } catch {
    window.localStorage.removeItem("pokhars-cart-v1");
    return {};
  }
}

function publicDescription(value: string | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  if (/(we can initially use|proposed mrp|for discussion|confirming margins|illustrative draft)/i.test(text)) return null;
  return text;
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogueReady, setCatalogueReady] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [cartReady, setCartReady] = useState(false);
  const [cartQuantity, setCartQuantity] = useState(0);
  const [cartError, setCartError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [productAddedToBag, setProductAddedToBag] = useState(false);
  const [productCartOpen, setProductCartOpen] = useState(false);
  const [productCouponInput, setProductCouponInput] = useState("");
  const [productCouponMessage, setProductCouponMessage] = useState<string | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const reviewsTrackRef = useRef<HTMLDivElement>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [openProductDetailSection, setOpenProductDetailSection] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "1" | "2" | "3" | "4" | "5">("all");
  const [reviewSort, setReviewSort] = useState<"recent" | "highest" | "lowest" | "pictures" | "picturesFirst" | "videosFirst" | "helpful">("recent");
  const [reviewFilterOpen, setReviewFilterOpen] = useState(false);
  const [reviewSortOpen, setReviewSortOpen] = useState(false);
  const [realReviews, setRealReviews] = useState<LiveProductReview[]>([]);
  const slideReviews = (direction: "next" | "previous") => {
    const track = reviewsTrackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".product-review-card");
    const distance = card ? card.getBoundingClientRect().width + 16 : track.clientWidth;
    track.scrollBy({ left: direction === "next" ? distance : -distance, behavior: "smooth" });
  };

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeToPublishedProducts(
        (next) => {
          if (!active) return;
          setProducts(next);
          setCatalogueReady(true);
          setCatalogueError(null);
        },
        (cause) => {
          if (!active) return;
          setCatalogueReady(true);
          setCatalogueError(cause.message || "The product catalogue could not be loaded.");
        },
      );
    } catch (cause) {
      setCatalogueReady(true);
      setCatalogueError(cause instanceof Error ? cause.message : "The product catalogue could not be loaded.");
    }
    return () => { active = false; unsubscribe?.(); };
  }, []);

  const product = useMemo(
    () => products.find((item) => item.id === slug || item.slug === slug),
    [products, slug],
  );
  const recommendations = useMemo(() => {
    if (!product) return [];
    return products
      .filter((item) => item.id !== product.id)
      .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
      .slice(0, 4);
  }, [products, product]);

  useEffect(() => {
    setImageFailed(false);
    setActiveImageIndex(0);
    setFeedback(null);
  }, [product?.id]);

  useEffect(() => {
    if (!product?.slug && !product?.id) return;
    let active = true;
    const productSlug = product.slug || product.id;
    void fetch("/api/product-reviews?productSlug=" + encodeURIComponent(productSlug))
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load customer reviews.");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        const reviews = Array.isArray(data.reviews) ? data.reviews : [];
        setRealReviews(reviews.map((review: { id: string; rating: number; content: string; displayName: string; createdAt?: string | null; media?: Array<{ url: string; type: "image" | "video" }>; helpfulCount?: number }) => ({
          id: review.id,
          initials: String(review.displayName || "Customer").trim().slice(0, 2).toUpperCase(),
          quote: String(review.content || ""),
          detail: "Verified customer feedback",
          stars: Number(review.rating) || 0,
          displayName: String(review.displayName || "Customer"),
          createdAt: review.createdAt ?? null,
          media: Array.isArray(review.media) ? review.media : [],
          helpfulCount: Number(review.helpfulCount) || 0,
        })));
      })
      .catch(() => { if (active) setRealReviews([]); });
    return () => { active = false; };
  }, [product?.slug, product?.id]);

  useEffect(() => {
    if (!product?.id || authLoading) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    setCartReady(false);
    setCartError(null);

    if (!user) {
      const guest = readGuestCart();
      setCartQuantity(guest[product.id] ?? 0);
      setCartReady(true);
      return () => { active = false; };
    }

    void (async () => {
      try {
        await mergeGuestCartIntoCloud(user.uid, readGuestCart());
        if (!active) return;
        window.localStorage.removeItem("pokhars-cart-v1");
        unsubscribe = subscribeToCloudCart(
          user.uid,
          (cart) => {
            if (!active) return;
            setCartQuantity(cart[product.id] ?? 0);
            setCartReady(true);
            setCartError(null);
          },
          (cause) => {
            if (!active) return;
            setCartError(cause.message || "Your bag could not be synced.");
            setCartReady(true);
          },
        );
      } catch (cause) {
        if (!active) return;
        setCartError(cause instanceof Error ? cause.message : "Your bag could not be synced.");
        setCartReady(true);
      }
    })();

    return () => { active = false; unsubscribe?.(); };
  }, [product?.id, authLoading, user]);

  async function addToBag(buyNow = false) {
    if (!product || !cartReady) return;
    setAdding(true);
    setCartError(null);
    setFeedback(null);
    try {
      if (cartQuantity + selectedQuantity > 20) throw new Error("You can add up to 20 packs of this flavour.");
      const nextQuantity = cartQuantity + selectedQuantity;
      if (user) {
        await saveCloudCartItem(user.uid, product.id, nextQuantity);
      } else {
        const guest = readGuestCart();
        guest[product.id] = nextQuantity;
        window.localStorage.setItem("pokhars-cart-v1", JSON.stringify(guest));
      }
      setCartQuantity(nextQuantity);
      setProductAddedToBag(true);
      setFeedback(String(selectedQuantity) + (selectedQuantity === 1 ? " pack added to your bag." : " packs added to your bag."));
      if (buyNow) setProductCartOpen(true);
    } catch (cause) {
      setCartError(cause instanceof Error ? cause.message : "This product could not be added to your bag.");
    } finally {
      setAdding(false);
    }
  }

  const productDetails = product ? [
    ["Ingredients", product.ingredients],
    ["Allergen information", product.allergenInfo],
    ["Nutrition information", product.nutritionInfo],
    ["Storage & shelf life", [product.storageInstructions, product.shelfLife ? "shelf life: " + product.shelfLife : ""].filter(Boolean).join("\n\n")],
    ["Product & licensing", [
      product.countryOfOrigin ? "country of origin: " + product.countryOfOrigin : "",
      product.manufacturerName ? "manufacturer / packer: " + product.manufacturerName : "",
      product.manufacturerAddress ? "address: " + product.manufacturerAddress : "",
      product.fssaiLicenseNumber ? "fssai licence: " + product.fssaiLicenseNumber : "",
    ].filter(Boolean).join("\n\n")],
  ].filter((item): item is [string, string] => Boolean(item[1]?.trim())) : [];
  const faqItems = product ? [
    {
      question: "What ingredients are used in this flavour?",
      answer: product.ingredients?.trim() || "Please refer to the ingredient list printed on the product pack for the complete details.",
    },
    {
      question: "Does this product contain any allergens?",
      answer: product.allergenInfo?.trim() || "Please check the allergen information printed on the product pack before consuming.",
    },
    {
      question: "How should I store the makhana?",
      answer: product.storageInstructions?.trim() || "Keep the pack sealed and store it in a cool, dry place. Follow the storage instructions printed on the pack.",
    },
    {
      question: "Where can I find nutrition and shelf-life details?",
      answer: [product.nutritionInfo?.trim(), product.shelfLife ? "Shelf life: " + product.shelfLife : ""].filter(Boolean).join("\n\n") || "Please check the nutrition panel and best-before details printed on the product pack.",
    },
    {
      question: "Is delivery available at my PIN code?",
      answer: "Enter your 6-digit PIN code in the delivery checker above the product details. It will show whether delivery is available and display the applicable delivery estimate and fee.",
    },
    {
      question: "How much does delivery cost?",
      answer: "The applicable delivery fee and estimated delivery window are shown after you check a serviceable PIN code.",
    },
  ] : [];

  const reviewSource: ReviewCard[] = realReviews.length > 0 ? realReviews : sampleReviews;
  const visibleReviews = reviewSource
    .filter((review) => reviewFilter === "all" || String(review.stars) === reviewFilter)
    .filter((review) => reviewSort !== "pictures" || Boolean(review.media?.some((item) => item.type === "image")))
    .slice()
    .sort((a, b) => {
      if (reviewSort === "highest") return b.stars - a.stars;
      if (reviewSort === "lowest") return a.stars - b.stars;
      if (reviewSort === "picturesFirst") return Number(Boolean(b.media?.some((item) => item.type === "image"))) - Number(Boolean(a.media?.some((item) => item.type === "image")));
      if (reviewSort === "videosFirst") return Number(Boolean(b.media?.some((item) => item.type === "video"))) - Number(Boolean(a.media?.some((item) => item.type === "video")));
      if (reviewSort === "helpful") return (b.helpfulCount || 0) - (a.helpfulCount || 0);
      if (reviewSort === "recent") return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      return 0;
    });
  const averageReviewRating = realReviews.length > 0 ? (realReviews.reduce((sum, review) => sum + review.stars, 0) / realReviews.length).toFixed(1) : "4.8";

  if (!catalogueReady) {
    return <main className="product-detail-shell" id="top"><div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>SNACK HAPPY</span></div><div className="product-detail-empty"><h1>Opening the flavour jar…</h1><p>Loading the latest POKHAR’S product details.</p></div></main>;
  }

  if (!product) {
    return (
      <main className="product-detail-shell">
        <div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>SNACK HAPPY</span></div>
        <div className="product-detail-empty">
          <h1>{catalogueError ? "Product details unavailable" : "Flavour not found"}</h1>
          <p>{catalogueError || "This product may have been hidden or unpublished. Explore the current POKHAR’S flavour collection."}</p>
          <Link className="product-detail-back" href="/#flavours">BACK TO ALL FLAVOURS</Link>
        </div>
      </main>
    );
  }

  const description = publicDescription(product.note);
  const productImages = [product.imageUrl, ...(product.imageUrls ?? [])].filter((url, index, all): url is string => Boolean(url) && all.indexOf(url) === index);
  const demoGalleryImages = [
    "/images/Madhubani Roasted Makhana Jar Packaging-2.png",
    "/images/Cream & Onion Makhana Jar Mockup-1.png",
    "/images/pokhars_jar_transparent.png",
    "/images/Madhubani Makhana Botanical Arrangement.png",
  ];
  const galleryImages = isDemoCatalogueMode && productImages.length < 2
    ? [...productImages, ...demoGalleryImages.filter((url) => !productImages.includes(url))]
    : productImages;
  const communityMediaImages = [
    ...galleryImages,
    "/images/pokhars_jar_transparent.png",
    "/images/pokhars-campaign-art [Recovered].webp",
    "/images/Rooted in Bihar Madhubani Sticker.png",
    "/images/mithila-flower.png",
    "/images/pokhars-brand-illustration.svg",
  ];
  return (
    <main className="product-detail-shell">
      <div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>BIG CRUNCH ENERGY</span><b>✳</b><span>SNACK HAPPY</span></div>
      <header className="site-header product-detail-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home">
          <span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <nav className="main-nav product-detail-nav">
          <Link href="/#flavours">Flavours</Link><Link href="/#story">Our story</Link><a href="mailto:officialpokhars@gmail.com">Contact</a>
        </nav>
        <AccountMenu />
        <Link className="product-detail-bag" href="/?openBag=1">{isDemoCatalogueMode ? "DEMO BAG ↗" : "YOUR BAG ↗"}</Link>
      </header>

      <section className="product-detail-main">
        <p className="product-breadcrumb"><Link href="/">Home</Link><span> / </span><Link href="/#flavours">Flavours</Link><span> / </span><strong>{product.name}</strong></p>
        <div className="product-detail-grid">
          <div className="product-detail-gallery" style={{ "--flavour": product.accent } as React.CSSProperties}>
            <div className="product-detail-media">
              <span className="product-detail-image-note">A little crunch. A lot of love.</span>
              {(isDemoCatalogueMode || product.tag) && <span className="product-detail-tag product-detail-image-tag">{isDemoCatalogueMode ? "Demo · not for sale" : product.tag}</span>}
              {galleryImages.length > 0 && !imageFailed ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img className="product-detail-image" src={galleryImages[activeImageIndex] || galleryImages[0]} alt={product.name + " product view " + (activeImageIndex + 1)} onError={() => setImageFailed(true)} />
              ) : (
                <div className="product-detail-fallback">
                  <strong>POKHAR’S</strong><span>{product.name}</span><small>{product.weight}</small>
                </div>
              )}
              {galleryImages.length > 1 && <div className="product-gallery-arrows"><button type="button" aria-label="Previous product image" onClick={() => setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)}>‹</button><span>{activeImageIndex + 1} / {galleryImages.length}</span><button type="button" aria-label="Next product image" onClick={() => setActiveImageIndex((i) => (i + 1) % galleryImages.length)}>›</button></div>}
            </div>
            {galleryImages.length > 1 && <div className="product-gallery-thumbnails" aria-label="Product photos">{galleryImages.map((url, index) => <button type="button" key={url} className={index === activeImageIndex ? "is-active" : ""} aria-label={"Show product photo " + (index + 1)} aria-pressed={index === activeImageIndex} onClick={() => { setActiveImageIndex(index); setImageFailed(false); }}><img src={url} alt="" loading="lazy" /></button>)}</div>}
            <div className="product-detail-gallery-caption"><span>Rooted in Bihar</span><span>✳</span><span>Made for your mood</span></div>
          </div>

          <div className="product-detail-info">
            <div className="product-detail-eyebrow"><span className="product-detail-live-dot" /> {product.category.charAt(0).toUpperCase() + product.category.slice(1)} · Roasted Makhana</div>
            <h1>{product.name}</h1>
            <p className="product-detail-flavour">{product.flavour}</p>
            <p className="product-detail-summary">{description || "A little crunch, a lot of love. Discover the POKHAR’S take on Bihar’s much-loved makhana."}</p>
            <div className="product-detail-price-line">
              <div className="product-detail-pricing"><strong>{money(product.price)}</strong>{product.mrp && product.mrp > product.price && <del>{money(product.mrp)}</del>}</div>
              <span className="product-detail-tax-note">Inclusive of applicable taxes</span>
            </div>
            <div className="product-detail-meta"><span>{product.weight}</span><span>{product.category}</span>{product.sku && <span>SKU · {product.sku}</span>}</div>
            <div className="product-detail-buy-box">
              <span className="product-detail-buy-label">Choose your quantity</span>
              <div className="product-detail-buy-row">
                <div className="product-detail-quantity" aria-label="Choose quantity">
                  <button type="button" aria-label="Decrease quantity" disabled={selectedQuantity <= 1} onClick={() => setSelectedQuantity((value) => Math.max(1, value - 1))}>−</button>
                  <output aria-live="polite">{selectedQuantity}</output>
                  <button type="button" aria-label="Increase quantity" disabled={cartQuantity + selectedQuantity >= 20} onClick={() => setSelectedQuantity((value) => Math.min(20 - cartQuantity, value + 1))}>+</button>
                </div>

              </div>
              <button className="product-detail-buy-now" type="button" disabled={!cartReady || adding || cartQuantity + selectedQuantity > 20} onClick={() => void addToBag(true)}>Buy it now</button>
              <button className="product-detail-add" type="button" disabled={!cartReady || adding || (!productAddedToBag && cartQuantity + selectedQuantity > 20)} onClick={() => { if (productAddedToBag) setProductCartOpen(true); else void addToBag(); }}>
                <span className="product-detail-add-label">{adding ? "Adding to Cart…" : productAddedToBag ? "Go to Cart" : "Add to Cart"} <b>↗</b></span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="product-detail-kid-gif" src="/images/Animated%20cartoon%20boy%20pointing%20down%20(0.5x).gif" alt="" aria-hidden="true" draggable="false" />
              </button>
              {feedback && <p className="product-detail-feedback" role="status">{feedback}</p>}
              {feedback && <button className="product-detail-viewbag" type="button" onClick={() => setProductCartOpen(true)}>VIEW YOUR BAG ↗</button>}
              {cartError && <p className="product-detail-feedback is-error" role="alert">{cartError}</p>}
              {!cartReady && <p className="product-detail-feedback">Preparing your saved bag…</p>}
              <p className="product-detail-safe-note"><span>✳</span> Secure checkout <span>✳</span> Made in Bihar <span>✳</span> Packed with care</p>
            </div>
            {productCartOpen && (
              <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
                if (event.target === event.currentTarget) setProductCartOpen(false);
              }}>
                <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="product-cart-title">
                  <div className="drawer-header">
                    <div><p className="section-kicker">YOUR FLAVOUR PICKS</p><h2 id="product-cart-title">Your bag <em>({cartQuantity})</em></h2></div>
                    <button className="close-drawer" type="button" aria-label="Close bag" onClick={() => setProductCartOpen(false)}>✕</button>
                  </div>
                  {cartQuantity === 0 ? (
                    <div className="empty-cart"><span>✳</span><h3>Your bag is feeling empty.</h3><p>Find your flavour and bring some crunch home.</p><button className="drawer-cta" type="button" onClick={() => setProductCartOpen(false)}>BACK TO FLAVOURS</button></div>
                  ) : (
                    <>
                      <div className="cart-lines">
                        <div className="cart-line">
                          <div className="cart-thumb" style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>P.</div>
                          <div className="cart-line-detail">
                            <strong>{product.name}</strong>
                            <span>{product.weight} · {money(product.price)}</span>
                            <div className="quantity-control">
                              <button type="button" disabled={cartQuantity <= 1} aria-label={"Remove one " + product.name} onClick={() => {
                                const next = cartQuantity - 1; setCartQuantity(next); setSelectedQuantity(1);
                                if (user) void saveCloudCartItem(user.uid, product.id, next);
                                else { const guest = readGuestCart(); if (next > 0) guest[product.id] = next; else delete guest[product.id]; window.localStorage.setItem("pokhars-cart-v1", JSON.stringify(guest)); }
                              }}>−</button>
                              <span>{cartQuantity}</span>
                              <button type="button" disabled={cartQuantity >= 20} aria-label={"Add one " + product.name} onClick={() => {
                                const next = cartQuantity + 1; setCartQuantity(next);
                                if (user) void saveCloudCartItem(user.uid, product.id, next);
                                else { const guest = readGuestCart(); guest[product.id] = next; window.localStorage.setItem("pokhars-cart-v1", JSON.stringify(guest)); }
                              }}>+</button>
                            </div>
                          </div>
                          <strong className="line-total">{money(product.price * cartQuantity)}</strong>
                        </div>
                      </div>
                      <div className="drawer-summary">
                        <p className="cart-sync-note">{user ? "✓ Cart synced to your account" : "Cart saved on this device"}</p>
                        <section className="price-breakdown" aria-label="Price breakup">
                          <div className="price-breakdown-row"><span>Items subtotal ({cartQuantity} {cartQuantity === 1 ? "pack" : "packs"})</span><strong>{money(product.price * cartQuantity)}</strong></div>
                          <div className="price-breakdown-row"><span>Discount / coupon</span><strong>{money(0)}</strong></div>
                          <div className="price-breakdown-row"><span>Delivery</span><strong>{isDemoCatalogueMode ? money(0) : "Calculated at checkout"}</strong></div>
                          <div className="price-breakdown-row"><span>GST / taxes</span><strong>{isDemoCatalogueMode ? "Not charged" : "Not included"}</strong></div>
                          <div className="price-breakdown-row price-breakdown-total"><span>{isDemoCatalogueMode ? "Total for test payment" : "Items total before delivery"}</span><strong>{money(product.price * cartQuantity)}</strong></div>
                        </section>
                        <div className="coupon-apply-row">
                          <label htmlFor="product-checkout-coupon">COUPON CODE<input id="product-checkout-coupon" maxLength={32} value={productCouponInput} onChange={(event) => { setProductCouponInput(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "")); setProductCouponMessage(null); }} placeholder="ENTER CODE" /></label>
                          <button type="button" disabled={!productCouponInput.trim() || !user} onClick={() => setProductCouponMessage(user ? "This coupon could not be applied to this test cart." : "Sign in before applying a coupon.")}>APPLY</button>
                        </div>
                        {productCouponMessage && <p className="checkout-feedback error" role="alert">{productCouponMessage}</p>}
                        <p className="price-breakdown-footnote">{isDemoCatalogueMode ? "Demo sample prices only. Coupon discounts are simulated; delivery and GST are not collected. This test order will not be shipped and will not change stock." : "This checkout is test-only. Delivery is confirmed at checkout. No real payment is collected."}</p>
                        {isDemoCatalogueMode ? (
                          <div className="checkout-notice demo-checkout-notice"><strong>DEMO TEST CHECKOUT · NO DELIVERY</strong><span>Use Razorpay Test Mode to simulate payment for sample products. No real money is taken, no parcel is shipped and sample stock is never changed.</span></div>
                        ) : <ShippingChecker subtotalPaise={Math.round(product.price * cartQuantity * 100)} weightGrams={(Number(product.weightGrams) || 0) * cartQuantity} />}
                        {!user ? <div className="checkout-notice">Sign in to choose a saved address/contact before test checkout. No real payment will be taken.</div> : <div className="checkout-notice">Your account is signed in. Checkout availability will be confirmed before payment.</div>}
                        <button className="drawer-cta checkout-button" type="button" onClick={() => {
                          if (!user) void signInWithGoogle().catch((cause) => setCartError(cause instanceof Error ? cause.message : "Please sign in to continue."));
                          else setCartError("Checkout is not available from this product preview yet.");
                        }}>{user ? "CONTINUE TO TEST PAYMENT" : "SIGN IN TO CHECK OUT"}</button>
                        <p className="checkout-method-note">UPI · CARDS · NETBANKING · WALLETS · PAYMENT OPTIONS SHOWN BY RAZORPAY</p>
                        <p className="checkout-live-note">{isDemoCatalogueMode ? "DEMO TEST ONLY · NO REAL MONEY · NO DELIVERY OR STOCK CHANGES" : "TEST MODE ONLY · NO REAL PAYMENT · LIVE PAYMENTS DISABLED"}</p>
                      </div>
                    </>
                  )}
                </aside>
              </div>
            )}
            <ShippingChecker subtotalPaise={Math.round(product.price * selectedQuantity * 100)} weightGrams={(Number(product.weightGrams) || 0) * selectedQuantity} />
            <section className="product-detail-inline-details" aria-label="Product information">
              <div className="product-detail-section-intro">
                <span>Good to know</span>
                <h2>Before you order</h2>
                <p>The details that matter, all in one place.</p>
              </div>
              <div className="product-detail-accordion-list">
                {[...productDetails, ["Delivery & returns", "Check delivery availability with your pin code above. Shipping and return eligibility are confirmed according to the store policy at checkout."]].map(([heading, value]) => {
                  const isOpen = openProductDetailSection === heading;
                  return (
                    <div className={`product-detail-accordion${isOpen ? " is-open" : ""}`} key={heading}>
                      <button type="button" className="product-detail-accordion-trigger" aria-expanded={isOpen} onClick={() => setOpenProductDetailSection((current) => current === heading ? null : heading)}>
                        <span>{heading}</span>
                        <span className="product-detail-accordion-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6" /></svg></span>
                      </button>
                      <div className="product-detail-accordion-panel" aria-hidden={!isOpen}>
                        <div className="product-detail-accordion-panel-inner"><p>{value}</p></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </section>

      <section className="product-detail-benefits" aria-label="The POKHAR’S promise">
        <article><img src="/images/pokhars-mithila-star.svg" alt="" aria-hidden="true" /><div><strong>Rooted in Bihar</strong><p>Celebrating the home of makhana in every pack.</p></div></article>
        <article><img src="/images/pokhars-mithila-star.svg" alt="" aria-hidden="true" /><div><strong>Made for the munch</strong><p>A feel-good crunch for your everyday snack break.</p></div></article>
        <article><img src="/images/pokhars-mithila-star.svg" alt="" aria-hidden="true" /><div><strong>Pokhar’s promise</strong><p>Thoughtfully presented, with product details shown clearly.</p></div></article>
      </section>
      <section className="product-detail-reviews" aria-labelledby="product-reviews-title">
        <div className="product-reviews-heading">
          <div>
            <p className="product-reviews-kicker">A little love from the community</p>
            <h2 id="product-reviews-title">What snack lovers say</h2>
            <p className="product-reviews-subtitle">A preview of how customer feedback will look on this page.</p>
          </div>
          <div className="product-reviews-heading-actions">
            <div className="product-reviews-controls" aria-label="Review actions">
              <Link className="product-reviews-write-button" href={"/products/" + encodeURIComponent(product.slug || product.id) + "/reviews/write"}>Write a review</Link>
              <div className="product-review-menu-wrap">
                <button className={"product-review-list-tool" + (reviewFilter !== "all" ? " is-active" : "")} type="button" aria-label="Filter reviews by star rating" aria-expanded={reviewFilterOpen} aria-haspopup="menu" onClick={() => { setReviewFilterOpen((open) => !open); setReviewSortOpen(false); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6.2 7.1v5.2l-3.6 1.8v-7L4 5Z" /></svg><span>Filter</span>
                </button>
                {reviewFilterOpen && <div className="product-review-dropdown product-review-filter-dropdown" role="menu" aria-label="Filter reviews by rating">
                  <button type="button" role="menuitemradio" aria-checked={reviewFilter === "all"} className={reviewFilter === "all" ? "is-selected" : ""} onClick={() => { setReviewFilter("all"); setReviewFilterOpen(false); }}><span>All ratings</span>{reviewFilter === "all" && <b>✓</b>}</button>
                  {[1, 2, 3, 4, 5].map((rating) => <button type="button" role="menuitemradio" aria-checked={reviewFilter === String(rating)} className={reviewFilter === String(rating) ? "is-selected" : ""} key={rating} onClick={() => { setReviewFilter(String(rating) as typeof reviewFilter); setReviewFilterOpen(false); }}><span><span className="product-review-filter-stars">{"★".repeat(rating)}{"☆".repeat(5-rating)}</span><small>{rating} {rating === 1 ? "star" : "stars"}</small></span>{reviewFilter === String(rating) && <b>✓</b>}</button>)}
                </div>}
              </div>
              <div className="product-review-menu-wrap">
                <button className={"product-review-list-tool" + (reviewSort !== "recent" ? " is-active" : "")} type="button" aria-label="Sort reviews" aria-expanded={reviewSortOpen} aria-haspopup="menu" onClick={() => { setReviewSortOpen((open) => !open); setReviewFilterOpen(false); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v15m0 0-3-3m3 3 3-3M16 20V5m0 0-3 3m3-3 3 3" /></svg><span>Sort</span>
                </button>
                {reviewSortOpen && <div className="product-review-dropdown product-review-sort-dropdown" role="menu" aria-label="Sort reviews">
                  {([
                    ["recent", "Most Recent"], ["highest", "Highest Rating"], ["lowest", "Lowest Rating"],
                    ["pictures", "Only Pictures"], ["picturesFirst", "Pictures First"], ["videosFirst", "Videos First"], ["helpful", "Most Helpful"],
                  ] as const).map(([value, label]) => <button type="button" role="menuitemradio" aria-checked={reviewSort === value} className={reviewSort === value ? "is-selected" : ""} key={value} onClick={() => { setReviewSort(value); setReviewSortOpen(false); }}>{reviewSort === value ? <b>✓</b> : <span className="product-review-sort-check" />}<span>{label}</span></button>)}
                </div>}
              </div>
            </div>
            <div className="product-reviews-score" aria-label="Sample review rating">
              <strong>{averageReviewRating}</strong><span>★★★★★</span><small>{realReviews.length > 0 ? realReviews.length + " verified review" + (realReviews.length === 1 ? "" : "s") : "sample rating · demo content"}</small>
            </div>
          </div>
        </div>
        <div className="product-reviews-carousel">
          <button className="product-reviews-arrow product-reviews-arrow-left" type="button" aria-label="Previous reviews" onClick={() => slideReviews("previous")}>‹</button>
          <div className="product-reviews-track" ref={reviewsTrackRef}>
            {visibleReviews.map((review, index) => (
              <Link className="product-review-card product-review-card-link" href={"/products/" + encodeURIComponent(product.slug || product.id) + "/reviews?review=" + (index + 1)} key={review.id || review.initials} aria-label={"Read review " + (index + 1)}>
                <div className="product-review-stars" aria-label={review.stars + " out of 5 stars"}>{"★".repeat(review.stars)}{"☆".repeat(5 - review.stars)}</div>
                <blockquote>“{review.quote}”</blockquote>
                <div className="product-review-person"><span>{review.initials}</span><div><strong>{review.displayName || "A sample customer"}</strong><small>{review.detail}{realReviews.length === 0 ? " · demo review " + (index + 1) : ""}</small></div></div>
              </Link>
            ))}
          </div>
          <button className="product-reviews-arrow product-reviews-arrow-right" type="button" aria-label="Next reviews" onClick={() => slideReviews("next")}>›</button>
        </div>
        <p className="product-reviews-disclaimer">{realReviews.length > 0 ? "Showing approved customer feedback submitted by POKHAR’S customers." : reviewFilter === "all" ? "All 8 reviews are sample content for layout testing only. They are not real customer testimonials or verified ratings." : "Showing " + (reviewFilter === "5" ? "five-star" : "four-star") + " sample reviews. These are not real customer testimonials or verified ratings."}</p>
      </section>

      <CommunityMediaGallery media={realReviews.flatMap((review) => review.media ?? []).map((item) => ({ src: item.url, type: item.type })).concat(realReviews.length > 0 ? [] : communityMediaImages.map((src) => ({ src, type: "image" as const })))} mediaLabel={realReviews.length > 0 ? "Customer review" : "POKHARS product preview"} note={realReviews.length > 0 ? "Photos and videos shared by POKHAR’S customers with their approved reviews." : undefined} uploadHref={"/products/" + encodeURIComponent(product.slug || product.id) + "/reviews/write"} />

      <section className="product-detail-mithila-prompt" aria-label="Questions? See all FAQs">
        <div className="product-detail-mithila-prompt-inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="product-detail-mithila-text product-detail-mithila-text-left" src="/images/TEXT1.png" alt="Hum kuch poochhna chahte hain?" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="product-detail-mithila-art" src="/images/PRODUCT%20PAGE.png" alt="Mithila illustration of a couple sharing POKHAR’S makhana" />
          <Link className="product-detail-mithila-faq-link" href="/faqs" aria-label="See all frequently asked questions">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="product-detail-mithila-text product-detail-mithila-text-right" src="/images/TEXT2.png" alt="Neeche See all FAQs wala button dabayein" />
          </Link>
        </div>
      </section>

      <section className="product-detail-faq" aria-labelledby="product-faq-title">
        <div className="product-faq-intro">
          <p className="product-faq-kicker">YOUR QUICK GUIDE</p>
          <h2 id="product-faq-title">Know Before You Buy</h2>
          <p className="product-faq-description">Everything you need to know, before your first bite.</p>
          <Link className="product-faq-see-all" href="/faqs">See all FAQs <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="product-faq-list">
          {faqItems.map((item, index) => (
            <article className={openFaqIndex === index ? "product-faq-item is-open" : "product-faq-item"} key={item.question}>
              <h3>
                <button
                  type="button"
                  id={"product-faq-trigger-" + index}
                  aria-expanded={openFaqIndex === index}
                  aria-controls={"product-faq-panel-" + index}
                  onClick={() => setOpenFaqIndex((current) => current === index ? null : index)}
                >
                  <span>{item.question}</span>
                  <span className="product-faq-toggle" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6" /></svg></span>
                </button>
              </h3>
              <div
                className="product-faq-answer"
                id={"product-faq-panel-" + index}
                role="region"
                aria-labelledby={"product-faq-trigger-" + index}
                hidden={openFaqIndex !== index}
              >
                <p>{item.answer}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="product-detail-related">
        <div className="product-detail-related-heading">
          <div><p className="section-kicker">MORE TO LOVE</p><h2>You may also like</h2></div>
          <Link href="/#flavours" className="story-link">ALL FLAVOURS ↗</Link>
        </div>
        {recommendations.length > 0 ? (
          <div className="product-detail-related-grid">
            {recommendations.map((item) => (
              <Link className="product-related-card" href={"/products/" + encodeURIComponent(item.slug || item.id)} key={item.id}>
                <div className="product-related-image">
                  {item.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={item.imageUrl} alt={item.name} loading="lazy" />
                  ) : <div className="product-pack" style={{ "--flavour": item.accent, "--flavour-ink": item.ink } as React.CSSProperties}><div className="pack-brand">POKHAR’S</div><div className="pack-name">{item.name}</div></div>}
                </div>
                <h3 className="product-related-name">{item.name}</h3>
                <p className="product-related-meta">{item.flavour} · {item.weight}</p>
                <div className="product-related-price"><span>{money(item.price)}</span><span>VIEW ↗</span></div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="product-detail-empty product-detail-empty-related">
            <h1>More flavours are on the way.</h1>
            <p>As soon as other approved POKHAR’S flavours are published, you’ll find them here.</p>
          </div>
        )}
      </section>

      <footer className="site-footer" id="footer">
        <section className="footer-newsletter" aria-label="POKHAR’S newsletter">
          <div>
            <p className="footer-kicker">A little note from Bihar</p>
            <h2>Good things,<br /><span>straight to your inbox.</span></h2>
            <p>New flavours, fresh batches and little stories from our side of the map.</p>
          </div>
          <form className="footer-subscribe" action="mailto:officialpokhars@gmail.com" method="post" encType="text/plain">
            <label htmlFor="product-footer-email">Your email address</label>
            <div><input id="product-footer-email" type="email" name="email" placeholder="you@example.com" required /><button type="submit">SAY HELLO ↗</button></div>
            <small>We’ll only use your email to reply to your note.</small>
          </form>
        </section>
        <div className="footer-main">
          <div className="footer-brand-column">
            <Link className="footer-logo-link" href="/" aria-label="POKHAR’S home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="footer-logo-image" src="/images/Pokhar%E2%80%99s%20Logo%20with%20Swoosh.png" alt="POKHAR’S logo" />
            </Link>
            <p>Rooted in Bihar. Made for your snack break.</p>
            <div className="footer-socials"><a href="https://www.instagram.com/pokhars__/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.youtube.com/" target="_blank" rel="noreferrer">YouTube</a></div>
          </div>
          <div className="footer-links">
            <div><strong>The good stuff</strong><Link href="/#flavours">Shop all flavours</Link><Link href="/our-story">Our story</Link><Link href="/#heritage">Mithila roots</Link><Link href="/#combo-builder">Build a combo</Link></div>
            <div><strong>Need a hand?</strong><Link href="/shipping-policy">Shipping &amp; delivery</Link><a href="mailto:officialpokhars@gmail.com">Contact us</a><a href="#top">Back to top ↑</a></div>
            <div><strong>Come say hello</strong><a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a><span>Made with roots &amp; heart<br />in Bihar, India</span></div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} POKHAR’S. All rights reserved.</span>
          <span>Good mood. Great crunch. · Bihar, India</span>
        </div>
      </footer>
    </main>
  );
}
