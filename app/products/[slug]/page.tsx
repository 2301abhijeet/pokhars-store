"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AccountMenu } from "@/components/auth/account-menu";
import { ShippingChecker } from "@/components/store/shipping-checker";
import { useAuth } from "@/components/auth/auth-provider";
import { mergeGuestCartIntoCloud, saveCloudCartItem, subscribeToCloudCart } from "@/lib/firebase/cart";
import type { CartQuantities } from "@/lib/firebase/cart";
import { subscribeToPublishedProducts } from "@/lib/firebase/catalogue";
import type { Product } from "@/lib/products";

const isDemoCatalogueMode = process.env.NEXT_PUBLIC_CATALOGUE_DEMO_MODE === "true";

const sampleReviews = [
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
  const { user, loading: authLoading } = useAuth();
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
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const reviewsTrackRef = useRef<HTMLDivElement>(null);
  const communityMediaTrackRef = useRef<HTMLDivElement>(null);
  const [showAllCommunityMedia, setShowAllCommunityMedia] = useState(false);
  const slideCommunityMedia = (direction: "next" | "previous") => {
    const track = communityMediaTrackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".product-community-media-card");
    const distance = card ? card.getBoundingClientRect().width + 14 : track.clientWidth;
    track.scrollBy({ left: direction === "next" ? distance : -distance, behavior: "smooth" });
  };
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
      setFeedback(String(selectedQuantity) + (selectedQuantity === 1 ? " pack added to your bag." : " packs added to your bag."));
      if (buyNow) window.location.href = "/?openBag=1";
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

  if (!catalogueReady) {
    return <main className="product-detail-shell"><div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>SNACK HAPPY</span></div><div className="product-detail-empty"><h1>Opening the flavour jar…</h1><p>Loading the latest POKHAR’S product details.</p></div></main>;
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
          <Link href="/#flavours">Flavours</Link><Link href="/#story">Our story</Link><Link href="/#heritage">Mithila vibes</Link>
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
                <span className="product-detail-stock-note">{cartQuantity > 0 ? String(cartQuantity) + " already in your bag" : "Freshly packed for you"}</span>
              </div>
              <button className="product-detail-add" type="button" disabled={!cartReady || adding || cartQuantity + selectedQuantity > 20} onClick={() => void addToBag()}>
                {adding ? "adding to bag…" : isDemoCatalogueMode ? "Add to demo bag" : "Add to bag"} <b>↗</b>
              </button>
              <button className="product-detail-buy-now" type="button" disabled={!cartReady || adding || cartQuantity + selectedQuantity > 20} onClick={() => void addToBag(true)}>Buy it now</button>
              {feedback && <p className="product-detail-feedback" role="status">{feedback}</p>}
              {feedback && <Link className="product-detail-viewbag" href="/?openBag=1">VIEW YOUR BAG ↗</Link>}
              {cartError && <p className="product-detail-feedback is-error" role="alert">{cartError}</p>}
              {!cartReady && <p className="product-detail-feedback">Preparing your saved bag…</p>}
              <p className="product-detail-safe-note"><span>✳</span> Secure checkout <span>✳</span> Made in Bihar <span>✳</span> Packed with care</p>
            </div>
            <ShippingChecker subtotalPaise={Math.round(product.price * selectedQuantity * 100)} weightGrams={(Number(product.weightGrams) || 0) * selectedQuantity} />
            <section className="product-detail-inline-details" aria-label="Product information">
              <div className="product-detail-section-intro">
                <span>Good to know</span>
                <h2>Before you order</h2>
                <p>The details that matter, all in one place.</p>
              </div>
              <div className="product-detail-accordion-list">
                {productDetails.map(([heading, value]) => (
                  <details className="product-detail-accordion" key={heading}>
                    <summary>{heading}<span aria-hidden="true">＋</span></summary>
                    <p>{value}</p>
                  </details>
                ))}
                <details className="product-detail-accordion">
                  <summary>Delivery & returns<span aria-hidden="true">＋</span></summary>
                  <p>Check delivery availability with your pin code above. Shipping and return eligibility are confirmed according to the store policy at checkout.</p>
                </details>
              </div>
            </section>
          </div>
        </div>
      </section>

      <section className="product-detail-benefits" aria-label="The POKHAR’S promise">
        <article><span>✳</span><div><strong>Rooted in Bihar</strong><p>Celebrating the home of makhana in every pack.</p></div></article>
        <article><span>✳</span><div><strong>Made for the munch</strong><p>A feel-good crunch for your everyday snack break.</p></div></article>
        <article><span>✳</span><div><strong>Pokhar’s promise</strong><p>Thoughtfully presented, with product details shown clearly.</p></div></article>
      </section>
      <section className="product-detail-reviews" aria-labelledby="product-reviews-title">
        <div className="product-reviews-heading">
          <div>
            <p className="product-reviews-kicker">A little love from the community</p>
            <h2 id="product-reviews-title">What snack lovers say</h2>
            <p className="product-reviews-subtitle">A preview of how customer feedback will look on this page.</p>
          </div>
          <div className="product-reviews-heading-side">
            <div className="product-reviews-score" aria-label="Sample review rating">
              <strong>4.8</strong><span>★★★★★</span><small>sample rating · demo content</small>
            </div>
          </div>
        </div>
        <div className="product-reviews-carousel">
          <button className="product-reviews-arrow product-reviews-arrow-left" type="button" aria-label="Previous reviews" onClick={() => slideReviews("previous")}>‹</button>
          <div className="product-reviews-track" ref={reviewsTrackRef}>
            {sampleReviews.map((review, index) => (
              <Link className="product-review-card product-review-card-link" href={"/products/" + encodeURIComponent(product.slug || product.id) + "/reviews?review=" + (index + 1)} key={review.initials} aria-label={"Read review " + (index + 1)}>
                <div className="product-review-stars" aria-label={review.stars + " out of 5 stars"}>{"★".repeat(review.stars)}{"☆".repeat(5 - review.stars)}</div>
                <blockquote>“{review.quote}”</blockquote>
                <div className="product-review-person"><span>{review.initials}</span><div><strong>A sample customer</strong><small>{review.detail} · demo review {index + 1}</small></div></div>
              </Link>
            ))}
          </div>
          <button className="product-reviews-arrow product-reviews-arrow-right" type="button" aria-label="Next reviews" onClick={() => slideReviews("next")}>›</button>
        </div>
        <p className="product-reviews-disclaimer">All 8 reviews are sample content for layout testing only. They are not real customer testimonials or verified ratings.</p>
      </section>

      <section className="product-faq-section" aria-labelledby="product-faq-title">
        <div className="product-faq-art-panel">
          <span className="product-faq-overline">A FEW THINGS, MADE CLEAR</span>
          <div className="product-faq-flower" aria-hidden="true">
            <svg viewBox="0 0 220 220" role="img">
              <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M110 184c-5-38-4-67 0-98m0 62c-28-25-47-31-68-28 13 24 34 37 68 37m0-21c27-25 46-31 67-28-12 24-34 37-67 37"/>
                <path d="M110 87c-30-16-37-43-18-61 13 10 20 24 18 61Zm0 0c30-16 37-43 18-61-13 10-20 24-18 61Zm0 0c-31-1-50-20-42-43 18 1 32 13 42 43Zm0 0c31-1 50-20 42-43-18 1-32 13-42 43Z"/>
                <path d="M110 87c-14-18-11-35 0-48 11 13 14 30 0 48Zm-57 88c-12-17-7-31 8-38 8 13 5 27-8 38Zm114 0c12-17 7-31-8-38-8 13-5 27 8 38Z"/>
                <path d="M82 184c-2 13-10 20-23 23m79-23c2 13 10 20 23 23"/>
                <circle cx="110" cy="87" r="5"/><circle cx="53" cy="175" r="4"/><circle cx="167" cy="175" r="4"/>
              </g>
              <g fill="currentColor"><circle cx="110" cy="16" r="3"/><circle cx="48" cy="143" r="3"/><circle cx="172" cy="143" r="3"/></g>
            </svg>
          </div>
          <span className="product-faq-side-note">ROOTED IN BIHAR · MADE WITH CARE</span>
        </div>
        <div className="product-faq-content">
          <p className="product-faq-kicker">THE POKHAR’S FAQS</p>
          <h2 id="product-faq-title">Good questions.<br/><em>Honest answers.</em></h2>
          <p className="product-faq-intro">A little more about the crunch, what’s inside, and getting your pack home.</p>
          <div className="product-faq-list">
            {[
              ["Is this makhana ready to eat?", "Yes. This is roasted makhana, made to enjoy straight from the pack. Keep the pack sealed between snack breaks to help retain its crunch."],
              ["Which flavour and pack size am I viewing?", product.flavour + " · " + product.weight + ". The product details above show the current listing and price."],
              ["What ingredients are used?", product.ingredients?.trim() || "Please refer to the ingredient information displayed in the product details. We only show confirmed product information here."],
              ["Does it contain any allergens?", product.allergenInfo?.trim() || "Please check the product label for the latest allergen declaration. If you have a specific allergy, contact us before ordering."],
              ["How should I store my pack?", product.storageInstructions?.trim() || "Store in a cool, dry place away from direct sunlight. Keep the pack tightly sealed after opening."],
              ["Can you deliver to my PIN code?", "Use the delivery checker above to enter your 6-digit PIN code. It will show whether your area is serviceable and the available delivery estimate."],
            ].map(([question, answer], index) => (
              <details className="product-faq-item" key={question}>
                <summary><span className="product-faq-number">{String(index + 1).padStart(2, "0")}</span><span>{question}</span><b aria-hidden="true">+</b></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="product-detail-community-media" aria-labelledby="product-community-media-title">
        <div className="product-community-media-heading">
          <h2 id="product-community-media-title">Customer photos and videos</h2>
          <button type="button" className="product-community-see-all" onClick={() => setShowAllCommunityMedia((value) => !value)}>
            {showAllCommunityMedia ? "Show less" : "See all"} <span aria-hidden="true">›</span>
          </button>
        </div>
        {communityMediaImages.length > 0 ? (
          <>
            <div className={showAllCommunityMedia ? "product-community-media-grid is-expanded" : "product-community-media-carousel"}>
              {!showAllCommunityMedia && <button className="product-community-media-arrow is-left" type="button" aria-label="Previous customer photos" onClick={() => slideCommunityMedia("previous")}>‹</button>}
              <div className="product-community-media-track" ref={communityMediaTrackRef}>
                {communityMediaImages.map((image, index) => (
                  <article className="product-community-media-card" key={image}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={product.name + " gallery preview " + (index + 1)} loading="lazy" />
                    <span className="product-community-media-label">POKHARS product preview</span>
                  </article>
                ))}
              </div>
              {!showAllCommunityMedia && <button className="product-community-media-arrow is-right" type="button" aria-label="Next customer photos" onClick={() => slideCommunityMedia("next")}>›</button>}
            </div>
            <p className="product-community-media-note">Sample product images shown for preview. Customer-submitted photos and videos can appear here once available.</p>
          </>
        ) : (
          <p className="product-community-media-empty">Customer photos and videos will appear here soon.</p>
        )}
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
    </main>
  );
}
