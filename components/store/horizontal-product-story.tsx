"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Product } from "@/lib/products";

type HorizontalProductStoryProps = {
  products: Product[];
  onAddToCart: (productId: string) => void;
  cartIsBusy?: boolean;
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function MakhanaPourScene() {
  return (
    <svg className="pokhars-pour-scene" viewBox="0 0 900 700" role="img" aria-label="POKHAR’S Peri-Peri makhana pouch pouring roasted makhana into a Mithila-inspired serving bowl">
      <defs>
        <linearGradient id="ppouch" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff4d7"/><stop offset="1" stopColor="#d8b27a"/></linearGradient>
        <linearGradient id="pbowl" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff2d5"/><stop offset="1" stopColor="#cda66d"/></linearGradient>
        <radialGradient id="pseed"><stop stopColor="#fff5d5"/><stop offset=".7" stopColor="#e8c78a"/><stop offset="1" stopColor="#c58b45"/></radialGradient>
        <clipPath id="pinside"><path d="M270 490 Q450 535 630 490 L600 590 Q450 635 300 590Z"/></clipPath>
      </defs>
      <ellipse cx="450" cy="630" rx="250" ry="24" fill="#73442b" opacity=".15"/>
      <g className="pour-leaves" fill="#477b35" stroke="#28572a" strokeWidth="2">
        <path d="M160 300 Q55 220 65 115 Q145 160 160 300Z"/><path d="M160 300 Q200 180 300 170 Q275 265 160 300Z"/><path d="M160 300 Q65 300 25 385 Q110 400 160 300Z"/>
        <path d="M160 300 Q110 210 80 145 M160 300 Q225 220 280 185 M160 300 Q85 330 40 375" fill="none" stroke="#b3c67b" strokeWidth="3"/>
      </g>
      <g className="pour-pack">
        <path d="M510 65 Q520 48 545 52 L812 82 Q835 86 831 111 L805 355 Q802 376 780 371 L510 340 Q486 337 491 313Z" fill="url(#ppouch)" stroke="#8d4b2e" strokeWidth="5"/>
        <path d="M510 65 Q520 48 545 52 L812 82 L808 111 L500 101Z" fill="#f4dfb7" stroke="#8d4b2e" strokeWidth="3"/>
        <path d="M491 300 L806 333 L801 358 Q799 376 780 371 L510 340 Q486 337 491 313Z" fill="#8b211f"/>
        <path d="M505 119 Q655 135 810 151 M502 133 Q655 149 807 165" fill="none" stroke="#b74835" strokeWidth="5"/>
        <text x="656" y="196" textAnchor="middle" fill="#75231f" fontSize="36" fontWeight="900">POKHAR’S</text>
        <text x="656" y="230" textAnchor="middle" fill="#51271e" fontSize="19" fontWeight="800">ROASTED MAKHANA</text>
        <rect x="584" y="245" width="145" height="34" rx="17" fill="#a62a25"/>
        <text x="656" y="268" textAnchor="middle" fill="#fff2d5" fontSize="17" fontWeight="900">PERI-PERI</text>
        <g fill="#477b35"><path d="M530 175 Q505 145 502 180 Q520 195 530 175Z"/><path d="M768 285 Q798 258 802 290 Q782 306 768 285Z"/></g>
        <path d="M492 305 Q482 321 501 340 L530 343 Q541 336 534 321Z" fill="#4c3026" stroke="#ad7040" strokeWidth="4"/>
        <text x="655" y="326" textAnchor="middle" fill="#fff1d4" fontSize="13" fontWeight="800">83 g · BIHAR MAKHANA</text>
      </g>
      <g className="pour-stream" fill="url(#pseed)" stroke="#bd8b4c" strokeWidth="2">
        <path className="pour-seed seed-one" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(510 350) rotate(20)"/>
        <path className="pour-seed seed-two" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(565 385) rotate(-18)"/>
        <path className="pour-seed seed-three" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(475 410) rotate(35)"/>
        <path className="pour-seed seed-four" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(535 445) rotate(-28)"/>
        <path className="pour-seed seed-five" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(590 455) rotate(18)"/>
        <path className="pour-seed seed-six" d="M0 -17 Q18 -20 20 -3 Q18 17 0 17 Q-19 13 -17 -4 Q-14 -16 0 -17Z" transform="translate(450 465) rotate(-12)"/>
      </g>
      <g className="pour-bowl">
        <path d="M265 485 Q450 440 635 485 Q620 590 550 614 Q450 645 350 614 Q280 590 265 485Z" fill="url(#pbowl)" stroke="#81432f" strokeWidth="8"/>
        <path d="M270 493 Q450 538 630 493" fill="none" stroke="#a62a25" strokeWidth="13"/>
        <path d="M286 516 Q450 552 614 516" fill="none" stroke="#477b35" strokeWidth="6"/>
        <g clipPath="url(#pinside)" fill="url(#pseed)" stroke="#bd8b4c" strokeWidth="2">
          <g className="bowl-fill-one"><ellipse cx="350" cy="520" rx="24" ry="18"/><ellipse cx="400" cy="514" rx="23" ry="18"/><ellipse cx="450" cy="520" rx="24" ry="18"/><ellipse cx="500" cy="514" rx="23" ry="18"/><ellipse cx="550" cy="520" rx="24" ry="18"/></g>
          <g className="bowl-fill-two"><ellipse cx="378" cy="486" rx="23" ry="18"/><ellipse cx="425" cy="480" rx="24" ry="18"/><ellipse cx="474" cy="485" rx="23" ry="18"/><ellipse cx="520" cy="486" rx="22" ry="18"/></g>
          <g className="bowl-fill-three"><ellipse cx="404" cy="455" rx="22" ry="17"/><ellipse cx="450" cy="450" rx="23" ry="18"/><ellipse cx="496" cy="456" rx="22" ry="17"/></g>
        </g>
        <path d="M280 536 Q450 574 620 536 M297 568 Q450 598 603 568" fill="none" stroke="#d45b42" strokeWidth="5"/>
        <path d="M315 586 Q450 619 585 586" fill="none" stroke="#477b35" strokeWidth="5"/>
        <g transform="translate(450 565)" fill="#df6550" stroke="#9e3028" strokeWidth="2"><ellipse cy="-13" rx="9" ry="18"/><ellipse cy="-13" rx="9" ry="18" transform="rotate(60)"/><ellipse cy="-13" rx="9" ry="18" transform="rotate(120)"/><ellipse cy="-13" rx="9" ry="18" transform="rotate(180)"/><ellipse cy="-13" rx="9" ry="18" transform="rotate(240)"/><ellipse cy="-13" rx="9" ry="18" transform="rotate(300)"/><circle r="6" fill="#f5c45d"/></g>
      </g>
    </svg>
  );
}

/**
 * Pinned horizontal product storytelling.
 * Normal vertical page scroll is mapped to the horizontal track position.
 * No animation library or autoplay is used.
 */
export function HorizontalProductStory({
  products,
  onAddToCart,
  cartIsBusy = false,
}: HorizontalProductStoryProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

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
      const scrollDistance = Math.max(1, section.offsetHeight - window.innerHeight);
      const bounds = section.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -bounds.top / scrollDistance));
      const horizontalDistance = Math.max(0, track.scrollWidth - stage.clientWidth);

      track.style.transform = `translate3d(${-horizontalDistance * progress}px, 0, 0)`;
      section.style.setProperty("--pour-progress", String(Math.min(1, Math.max(0, progress * products.length))));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }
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
      style={{ "--panel-count": products.length + 1, "--pour-progress": 0 } as CSSProperties}
      aria-label="Explore POKHAR’S makhana flavours"
    >
      <div ref={stageRef} className="pokhars-horizontal-stage">
        <div className="pokhars-horizontal-heading">
          <span>THE POKHAR’S FLAVOUR CLUB</span>
          <span>SCROLL TO DISCOVER <i>↓</i></span>
        </div>

        <div ref={trackRef} className="pokhars-horizontal-track">
          <article className="pokhars-horizontal-trend-panel" aria-label="Trending POKHAR’S flavours">
            <div className="pokhars-horizontal-trend-copy">
              <p>✳ THE POKHAR’S FLAVOUR CLUB</p>
              <h2>TRENDING</h2>
              <h3>Makhana Flavours</h3>
              <span>Big crunch energy. Bihar-born flavour. Find your new snack-time favourite.</span>
              <a href="#pokhars-horizontal-products">EXPLORE FLAVOURS <b>↗</b></a>
            </div>
            <div className="pokhars-horizontal-trend-art" aria-hidden="true">
              <span className="trend-spark trend-spark-one">✳</span>
              <span className="trend-spark trend-spark-two">✿</span>
              <MakhanaPourScene />
              <span className="trend-art-caption">ROOTED IN BIHAR</span>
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
                  <p className="pokhars-horizontal-overline">A LITTLE CRUNCH. A LOT OF LOVE.</p>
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
                      EXPLORE FLAVOUR <span>↗</span>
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
                        onClick={() => onAddToCart(product.id)}
                      >
                        ADD TO BAG +
                      </button>
                    )}
                  </div>
                </div>

                <div className="pokhars-horizontal-art">
                  <span className="pokhars-horizontal-orbit pokhars-horizontal-orbit-one" />
                  <span className="pokhars-horizontal-orbit pokhars-horizontal-orbit-two" />
                  <span className="pokhars-horizontal-art-stamp">ROOTED IN<br />BIHAR</span>
                  {product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.imageUrl}
                      alt={product.name + " roasted makhana pack"}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  ) : (
                    <div className="pokhars-horizontal-pack" aria-label={product.name + " pack preview"}>
                      <span className="pokhars-horizontal-pack-brand">POKHAR’S</span>
                      <span className="pokhars-horizontal-pack-rule" />
                      <strong>{product.name}</strong>
                      <span className="pokhars-horizontal-pack-symbol">{product.symbol || "✳"}</span>
                      <small>ROASTED MAKHANA · {product.weight}</small>
                    </div>
                  )}
                  <span className="pokhars-horizontal-art-caption">MAKHANA WITH A MOOD</span>
                </div>
              </div>
              <span className="pokhars-horizontal-panel-number">POKHAR’S · {String(index + 1).padStart(2, "0")}</span>
              <Link className="pokhars-horizontal-learn" href={"/products/" + encodeURIComponent(product.slug || product.id)}>LEARN MORE <span>↗</span></Link>
            </div>
            </article>
          ))}
          </div>
        </div>

        <div className="pokhars-horizontal-progress" aria-hidden="true">
          <span ref={progressRef} />
        </div>
      </div>
    </section>
  );
}
