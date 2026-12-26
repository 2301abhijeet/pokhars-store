"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Product } from "@/lib/products";

type HorizontalProductStoryProps = {
  products: Product[];
  onAddToCart: (productId: string) => void;
  onOpenCart: () => void;
  cartIsBusy?: boolean;
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Pinned horizontal product storytelling.
 * Normal vertical page scroll is mapped to the horizontal track position.
 * No animation library or autoplay is used.
 */

export function HorizontalProductStory({
  products,
  onAddToCart,
  onOpenCart,
  cartIsBusy = false,
}: HorizontalProductStoryProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [animatingProductId, setAnimatingProductId] = useState<string | null>(null);
  const [successProductId, setSuccessProductId] = useState<string | null>(null);
  const addingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addingTimerRef.current !== null) window.clearTimeout(addingTimerRef.current);
    };
  }, []);

  function handleAnimatedAddToCart(productId: string) {
    if (cartIsBusy || animatingProductId !== null) return;

    if (addingTimerRef.current !== null) window.clearTimeout(addingTimerRef.current);

    setSuccessProductId(null);
    setAnimatingProductId(productId);
    onAddToCart(productId);

    addingTimerRef.current = window.setTimeout(() => {
      setAnimatingProductId(null);
      // Keep GO TO CART visible after the add. The parent addToCart handler
      // also opens the cart drawer, so the customer can review the bag.
      setSuccessProductId(productId);
      addingTimerRef.current = null;
    }, 850);
  }

  useEffect(() => {
    if (products.length < 2) return;

    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    let frame = 0;

    const update = () => {
      frame = 0;

      // Use the rendered track layout width (not its overflow width) so
      // decorative artwork cannot inflate the horizontal travel distance.
      const horizontalDistance = Math.max(0, track.offsetWidth - stage.clientWidth);
      const requiredSectionHeight = Math.ceil(stage.clientHeight + horizontalDistance);
      if (Math.abs(section.offsetHeight - requiredSectionHeight) > 1) {
        section.style.height = `${requiredSectionHeight}px`;
      }

      // The scroll range is the exact distance the sticky stage can remain
      // pinned inside this section. Mapping against that range guarantees the
      // final panel reaches the viewport edge exactly as the pin ends.
      const scrollDistance = Math.max(1, section.offsetHeight - stage.clientHeight);
      const bounds = section.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -bounds.top / scrollDistance));

      track.style.transform = `translate3d(${-horizontalDistance * progress}px, 0, 0)`;
    };

    const requestUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    const observer = new ResizeObserver(requestUpdate);
    observer.observe(section);
    observer.observe(stage);
    observer.observe(track);
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    requestUpdate();

    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [products.length]);

  if (products.length < 2) return null;

  return (
    <section
      ref={sectionRef}
      className="pokhars-horizontal-scroll"
      style={{ "--panel-count": products.length + 1 } as CSSProperties}
      aria-label="Explore POKHAR’S makhana flavours"
    >
      <div ref={stageRef} className="pokhars-horizontal-stage">
        <div className="pokhars-horizontal-heading">
          <span>Scroll to Explore <i>↓</i></span>
        </div>

        <div ref={trackRef} className="pokhars-horizontal-track">
          <article className="pokhars-horizontal-trend-panel" aria-label="Trending POKHAR’S flavours">
            <img className="pokhars-trend-leaf pokhars-trend-leaf-top" src="https://raw.githubusercontent.com/2301abhijeet/pokhars-store/feature/scroll-driven-cinematic-hero/public/images/01_green_leaf_branch.webp" alt="" aria-hidden="true" />
            <img className="pokhars-trend-leaf pokhars-trend-leaf-bottom" src="https://raw.githubusercontent.com/2301abhijeet/pokhars-store/feature/scroll-driven-cinematic-hero/public/images/01_green_leaf_branch.webp" alt="" aria-hidden="true" />
            <div className="pokhars-horizontal-trend-copy">
              <p>✳ The Pokhar&apos;s flavour club</p>
              <h2>TRENDING</h2>
              <h3>Makhana Flavours</h3>
              <span>Big crunch energy. Bihar-born flavour. Find your new snack-time favourite.</span>
              <a href="#pokhars-horizontal-products">Explore Flavours </a>
            </div>
            <div className="pokhars-horizontal-trend-art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="pokhars-horizontal-trend-gif"
                src="https://raw.githubusercontent.com/2301abhijeet/pokhars-store/feature/scroll-driven-cinematic-hero/public/Peri-Peri%20Makhana%20Pour%20Animation%20(0.25x).gif"
                alt="POKHAR’S makhana pouch pouring roasted makhana into a Mithila-style bowl"
                loading="eager"
                decoding="async"
              />
            </div>
          </article>
          <div className="pokhars-horizontal-product-panels" id="pokhars-horizontal-products">
          {products.map((product, index) => (
            <article
              className="pokhars-horizontal-panel"
              key={product.id}
              style={{
                "--flavour": product.accent || "#86191f",
                "--flavour-ink": product.ink || "#451014",
              } as CSSProperties}
            >
              <div className="pokhars-horizontal-product-card">
              <div className="pokhars-horizontal-panel-inner">
                <div className="pokhars-horizontal-copy">
                  <p className="pokhars-horizontal-kicker">
                    <span>0{index + 1}</span> / 0{products.length} · {product.category.toUpperCase()}
                  </p>
                  <p className="pokhars-horizontal-overline">A Little Crunch. A lot of Love.</p>
                  <h2>{product.name}</h2>
                  <p className="pokhars-horizontal-flavour">{product.flavour}</p>
                  <p className="pokhars-horizontal-description">{product.tagline || product.note}</p>

                  <div className="pokhars-horizontal-meta">
                    <strong>{formatPrice(product.price)}</strong>
                    <span>{product.weight}</span>
                    {product.tag ? <em>{product.tag}</em> : null}
                  </div>

                  <div className="pokhars-horizontal-actions">
                    <Link
                      href={"/products/" + encodeURIComponent(product.slug || product.id)}
                      className="pokhars-horizontal-link"
                    >
                      Explore flavour 
                    </Link>
                    {product.isDemo ? (
                      <span
                        className="pokhars-horizontal-demo-label"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          border: "1px solid currentColor",
                          borderRadius: "999px",
                          padding: "0.65rem 0.85rem",
                          fontSize: "0.65rem",
                          fontWeight: 800,
                          letterSpacing: "0.09em",
                        }}
                      >
                        DEMO · NOT FOR SALE
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="pokhars-horizontal-add"
                        disabled={cartIsBusy}
                        onClick={() => onOpenCart()}
                      >
                        GO TO CART
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="pokhars-horizontal-art"
                  onPointerMove={(event) => {
                    if (event.pointerType !== "mouse") return;
                    const bounds = event.currentTarget.getBoundingClientRect();
                    const x = (event.clientX - bounds.left) / bounds.width;
                    const y = (event.clientY - bounds.top) / bounds.height;
                    event.currentTarget.style.setProperty("--product-tilt-x", ((0.5 - y) * 6).toFixed(2) + "deg");
                    event.currentTarget.style.setProperty("--product-tilt-y", ((x - 0.5) * 8).toFixed(2) + "deg");
                    event.currentTarget.style.setProperty("--product-shift-x", ((x - 0.5) * 9).toFixed(2) + "px");
                    event.currentTarget.style.setProperty("--product-shift-y", ((y - 0.5) * -7).toFixed(2) + "px");
                  }}
                  onPointerLeave={(event) => {
                    event.currentTarget.style.setProperty("--product-tilt-x", "0deg");
                    event.currentTarget.style.setProperty("--product-tilt-y", "0deg");
                    event.currentTarget.style.setProperty("--product-shift-x", "0px");
                    event.currentTarget.style.setProperty("--product-shift-y", "0px");
                  }}
                >
                  <span className="pokhars-horizontal-orbit pokhars-horizontal-orbit-one" />
                  <span className="pokhars-horizontal-orbit pokhars-horizontal-orbit-two" />
                  <img
  className="pokhars-horizontal-art-sticker"
  src="/images/Rooted%20in%20Bihar%20Madhubani%20Sticker.png"
  alt="Rooted in Bihar Madhubani sticker"
/>
                  {/* Botanical artwork stays behind the real, admin-managed product image. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="pokhars-horizontal-product-leaves"
                    src="/images/Madhubani%20Makhana%20Botanical%20Arrangement.png"
                    alt=""
                    aria-hidden="true"
                  />
                  <div className="pokhars-horizontal-product-float">
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="pokhars-horizontal-product-image"
                        src={product.imageUrl}
                        alt={product.name + " roasted makhana pack"}
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    ) : (
                      <div className="pokhars-horizontal-image-prompt">
                        <span>✳</span>
                        <strong>YOUR PRODUCT IMAGE</strong>
                        <small>UPLOAD FROM ADMIN PANEL</small>
                      </div>
                    )}
                  </div>
                  <span className="pokhars-horizontal-art-caption">Makhana with a mood</span>
                </div>
              </div>
              <span className="pokhars-horizontal-panel-number">POKHAR’S · {String(index + 1).padStart(2, "0")}</span>
              <button
                type="button"
                className={[
                  "pokhars-horizontal-learn",
                  animatingProductId === product.id ? "is-adding" : "",
                  successProductId === product.id ? "is-success" : "",
                ].filter(Boolean).join(" ")}
                disabled={cartIsBusy || animatingProductId !== null}
                aria-label={
                  animatingProductId === product.id
                    ? "Adding " + product.name + " to cart"
                    : successProductId === product.id
                      ? product.name + " added to cart"
                      : "Add " + product.name + " to cart"
                }
                title={"Add " + product.name + " to cart"}
                onClick={() => {
  if (successProductId === product.id) {
    onOpenCart();
    return;
  }

  handleAnimatedAddToCart(product.id);
}}
              >
                <span className="pokhars-horizontal-cart-progress" aria-hidden="true" />
                <svg
                  className="pokhars-horizontal-cart-icon"
                  viewBox="0 0 24 24"
                  width="25"
                  height="25"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                <span className="pokhars-horizontal-cart-label">
                  {animatingProductId === product.id
                    ? "ADDING TO BAG…"
                    : successProductId === product.id
                      ? "Go to Cart"
                      : "Add to Cart"}
                </span>
              </button>
            </div>
            </article>
          ))}
          </div>
        </div>

      </div>
    </section>
  );
}
