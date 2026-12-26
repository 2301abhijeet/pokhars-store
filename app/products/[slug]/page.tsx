"use client";

import { useEffect, useMemo, useState } from "react";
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

  const detailSections = product ? [
    ["INGREDIENTS", product.ingredients],
    ["ALLERGEN INFORMATION", product.allergenInfo],
    ["NUTRITION INFORMATION", product.nutritionInfo],
    ["STORAGE INSTRUCTIONS", product.storageInstructions],
    ["SHELF LIFE", product.shelfLife],
  ].filter((item): item is [string, string] => Boolean(item[1]?.trim())) : [];

  const packFacts = product ? [
    ["FLAVOUR", product.flavour],
    ["NET WEIGHT", product.weight],
    ["SKU", product.sku],
    ["COUNTRY OF ORIGIN", product.countryOfOrigin],
    ["MANUFACTURER / PACKER", product.manufacturerName],
    ["MANUFACTURER ADDRESS", product.manufacturerAddress],
    ["FSSAI LICENCE", product.fssaiLicenseNumber],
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
  return (
    <main className="product-detail-shell">
      <div className="announcement"><span>MADE IN BIHAR</span><b>✳</b><span>BIG CRUNCH ENERGY</span><b>✳</b><span>SNACK HAPPY</span></div>
      <header className="site-header product-detail-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home">
          <span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <nav className="main-nav product-detail-nav">
          <Link href="/#flavours">FLAVOURS</Link><Link href="/#story">OUR STORY</Link><Link href="/#heritage">MITHILA VIBES</Link>
        </nav>
        <AccountMenu />
        <Link className="product-detail-bag" href="/?openBag=1">{isDemoCatalogueMode ? "DEMO BAG ↗" : "YOUR BAG ↗"}</Link>
      </header>

      {isDemoCatalogueMode && <div className="demo-store-banner product-demo-banner" role="note"><strong>DEMO PRODUCT · NOT FOR SALE</strong><span>This is a sample listing for website development. Product image, price and food-label details are illustrative, not a final retail offer or approved food label.</span></div>}
      <section className="product-detail-main">
        <p className="product-breadcrumb"><Link href="/">HOME</Link><span> / </span><Link href="/#flavours">FLAVOURS</Link><span> / </span><strong>{product.name.toUpperCase()}</strong></p>
        <div className="product-detail-grid">
          <div className="product-detail-gallery" style={{ "--flavour": product.accent } as React.CSSProperties}>
            <div className="product-detail-media">
              <span className="product-detail-image-note">A LITTLE CRUNCH. A LOT OF LOVE.</span>
              {(isDemoCatalogueMode || product.tag) && <span className="product-detail-tag product-detail-image-tag">{isDemoCatalogueMode ? "demo · not for sale" : product.tag}</span>}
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
            <div className="product-detail-gallery-caption"><span>ROOTED IN BIHAR</span><span>✳</span><span>MADE FOR YOUR MOOD</span></div>
          </div>

          <div className="product-detail-info">
            <div className="product-detail-eyebrow"><span className="product-detail-live-dot" /> {product.category.toUpperCase()} · ROASTED MAKHANA</div>
            <h1>{product.name}</h1>
            <p className="product-detail-flavour">{product.flavour}</p>
            <p className="product-detail-summary">{description || "A little crunch, a lot of love. Discover the POKHAR’S take on Bihar’s much-loved makhana."}</p>
            <div className="product-detail-price-line">
              <div className="product-detail-pricing"><strong>{money(product.price)}</strong>{product.mrp && product.mrp > product.price && <del>{money(product.mrp)}</del>}</div>
              <span className="product-detail-tax-note">Inclusive of applicable taxes</span>
            </div>
            <div className="product-detail-meta"><span>{product.weight}</span><span>{product.category}</span>{product.sku && <span>SKU · {product.sku}</span>}</div>
            <div className="product-detail-buy-box">
              <span className="product-detail-buy-label">CHOOSE YOUR QUANTITY</span>
              <div className="product-detail-buy-row">
                <div className="product-detail-quantity" aria-label="Choose quantity">
                  <button type="button" aria-label="Decrease quantity" disabled={selectedQuantity <= 1} onClick={() => setSelectedQuantity((value) => Math.max(1, value - 1))}>−</button>
                  <output aria-live="polite">{selectedQuantity}</output>
                  <button type="button" aria-label="Increase quantity" disabled={cartQuantity + selectedQuantity >= 20} onClick={() => setSelectedQuantity((value) => Math.min(20 - cartQuantity, value + 1))}>+</button>
                </div>
                <span className="product-detail-stock-note">{cartQuantity > 0 ? String(cartQuantity) + " already in your bag" : "Freshly packed for you"}</span>
              </div>
              <button className="product-detail-add" type="button" disabled={!cartReady || adding || cartQuantity + selectedQuantity > 20} onClick={() => void addToBag()}>
                {adding ? "adding to bag…" : isDemoCatalogueMode ? "add to demo bag" : "add to bag"} <b>↗</b>
              </button>
              <button className="product-detail-buy-now" type="button" disabled={!cartReady || adding || cartQuantity + selectedQuantity > 20} onClick={() => void addToBag(true)}>BUY IT NOW</button>
              {feedback && <p className="product-detail-feedback" role="status">{feedback}</p>}
              {feedback && <Link className="product-detail-viewbag" href="/?openBag=1">VIEW YOUR BAG ↗</Link>}
              {cartError && <p className="product-detail-feedback is-error" role="alert">{cartError}</p>}
              {!cartReady && <p className="product-detail-feedback">Preparing your saved bag…</p>}
              <p className="product-detail-safe-note"><span>✳</span> Secure checkout <span>✳</span> Made in Bihar <span>✳</span> Packed with care</p>
            </div>
            <ShippingChecker subtotalPaise={Math.round(product.price * selectedQuantity * 100)} weightGrams={(Number(product.weightGrams) || 0) * selectedQuantity} />
          </div>
        </div>
      </section>

      <section className="product-detail-benefits" aria-label="The POKHAR’S promise">
        <article><span>✳</span><div><strong>ROOTED IN BIHAR</strong><p>Celebrating the home of makhana in every pack.</p></div></article>
        <article><span>✳</span><div><strong>MADE FOR THE MUNCH</strong><p>A feel-good crunch for your everyday snack break.</p></div></article>
        <article><span>✳</span><div><strong>POKHAR’S PROMISE</strong><p>Thoughtfully presented, with product details shown clearly.</p></div></article>
      </section>
      <section className="product-detail-sections product-detail-accordions" aria-label="Product information">
        <div className="product-detail-section-intro"><span>GOOD TO KNOW</span><h2>Before you order</h2><p>Everything you need to know about this pack.</p></div>
        <div className="product-detail-accordion-list">
          {detailSections.length > 0 ? detailSections.map(([heading, value]) => (
            <details className="product-detail-accordion" key={heading}><summary>{heading}<span aria-hidden="true">＋</span></summary><p>{value}</p></details>
          )) : <div className="product-detail-information-pending">Verified product information for this flavour will be added here before it is available for sale.</div>}
          {packFacts.filter(([label]) => !["FLAVOUR", "NET WEIGHT", "SKU"].includes(label)).map(([label, value]) => (
            <details className="product-detail-accordion" key={label}><summary>{label}<span aria-hidden="true">＋</span></summary><p>{value}</p></details>
          ))}
          <details className="product-detail-accordion"><summary>DELIVERY & RETURNS<span aria-hidden="true">＋</span></summary><p>Check delivery availability with your PIN code above. Shipping and return eligibility are confirmed according to the store policy at checkout.</p></details>
        </div>
      </section>

      <section className="product-detail-reviews" aria-labelledby="product-reviews-title">
        <div className="product-reviews-heading">
          <div>
            <p className="product-reviews-kicker">A little love from the community</p>
            <h2 id="product-reviews-title">What snack lovers say</h2>
            <p className="product-reviews-subtitle">A preview of how customer feedback will look on this page.</p>
          </div>
          <div className="product-reviews-score" aria-label="Sample review rating">
            <strong>4.8</strong><span>★★★★★</span><small>sample rating · demo content</small>
          </div>
        </div>
        <div className="product-reviews-grid">
          <article className="product-review-card">
            <div className="product-review-stars" aria-label="5 out of 5 stars">★★★★★</div>
            <blockquote>“Light, crunchy and full of flavour. A lovely snack to keep around for tea time.”</blockquote>
            <div className="product-review-person"><span>AS</span><div><strong>A sample customer</strong><small>Flavour and crunch · demo review</small></div></div>
          </article>
          <article className="product-review-card">
            <div className="product-review-stars" aria-label="5 out of 5 stars">★★★★★</div>
            <blockquote>“The seasoning feels balanced, and the makhana has a satisfying crunch.”</blockquote>
            <div className="product-review-person"><span>RK</span><div><strong>A sample customer</strong><small>Taste and texture · demo review</small></div></div>
          </article>
          <article className="product-review-card">
            <div className="product-review-stars" aria-label="4 out of 5 stars">★★★★☆</div>
            <blockquote>“A thoughtful snack option. I would love to try the other flavours too.”</blockquote>
            <div className="product-review-person"><span>MP</span><div><strong>A sample customer</strong><small>Overall experience · demo review</small></div></div>
          </article>
        </div>
        <p className="product-reviews-disclaimer">Demo reviews for layout testing only. These are not real customer testimonials or verified ratings.</p>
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
