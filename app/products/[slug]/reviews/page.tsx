"use client";

import Link from "next/link";
import { CommunityMediaGallery } from "@/components/store/community-media-gallery";
import { useParams, useSearchParams } from "next/navigation";

const reviews = [
  { initials: "AS", quote: "Light, crunchy and full of flavour. A lovely snack to keep around for tea time.", detail: "Flavour and crunch", stars: 5, date: "Sample review" },
  { initials: "RK", quote: "The seasoning feels balanced, and the makhana has a satisfying crunch.", detail: "Taste and texture", stars: 5, date: "Sample review" },
  { initials: "MP", quote: "A thoughtful snack option. I would love to try the other flavours too.", detail: "Overall experience", stars: 4, date: "Sample review" },
  { initials: "NK", quote: "A nice little snack for the evening. The crunch makes every bite enjoyable.", detail: "Everyday snacking", stars: 5, date: "Sample review" },
  { initials: "PS", quote: "Loved the flavour and the light texture. It feels different from regular snacks.", detail: "Flavour experience", stars: 5, date: "Sample review" },
  { initials: "AM", quote: "A cheerful addition to tea time. I would be happy to explore more flavours.", detail: "Tea-time snack", stars: 4, date: "Sample review" },
  { initials: "SG", quote: "Crispy, tasty and easy to enjoy whenever a small snack craving hits.", detail: "Crunch and taste", stars: 5, date: "Sample review" },
  { initials: "VR", quote: "The packaging looks lovely, and the makhana makes a satisfying crunchy snack.", detail: "Packaging and product", stars: 5, date: "Sample review" },
];

export default function ProductReviewsPage() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const slug = params.slug;
  const selected = Math.max(1, Math.min(reviews.length, Number(search.get("review")) || 1));
  const selectedReview = reviews[selected - 1];
  const productName = decodeURIComponent(slug).replace(/-/g, " ").replace(/\\b\\w/g, (letter) => letter.toUpperCase());
  const counts = [0, 0, 0, 2, 6];
  return (
    <main className="product-review-detail-page">
      <header className="product-review-detail-header">
        <Link className="product-review-detail-brand" href="/"> <span className="brand-mark">P</span><span>POKHAR’S</span></Link>
        <Link className="product-review-back" href={"/products/" + encodeURIComponent(slug)}>← Back to product</Link>
      </header>
      <div className="product-review-detail-wrap">
        <nav className="product-review-breadcrumb"><Link href="/">Home</Link><span>/</span><Link href={"/products/" + encodeURIComponent(slug)}>{productName}</Link><span>/</span><strong>Customer reviews</strong></nav>
        <section className="product-review-summary-panel">
          <div className="product-review-summary-copy">
            <span className="product-review-eyebrow">THE COMMUNITY SPEAKS</span>
            <h1>Customer reviews</h1>
            <p>Little notes from snack lovers about {productName}.</p>
            <span className="product-review-demo-note">Sample reviews for preview only · Not verified customer feedback</span>
          </div>
          <div className="product-review-summary-score"><strong>4.8</strong><span>★★★★★</span><small>Sample rating · 8 reviews</small></div>
          <div className="product-review-breakdown">
            {[5,4,3,2,1].map((rating) => <div className="product-review-breakdown-row" key={rating}><span>{rating} ★</span><i><b style={{ width: (counts[rating - 1] / 8 * 100) + "%" }} /></i><small>{counts[rating - 1]}</small></div>)}
          </div>
        </section>
        <section className="product-review-detail-content">
          <div className="product-review-detail-section-head"><div><span className="product-review-eyebrow">REAL TALK, LITTLE BITES</span><h2>What customers are saying</h2></div><span className="product-review-count">8 sample reviews</span></div>
          <article className="product-review-featured" id={"review-" + selected}>
            <div className="product-review-featured-top"><span className="product-review-avatar">{selectedReview.initials}</span><div><strong>A sample customer</strong><small>{selectedReview.date} · {selectedReview.detail}</small></div><span className="product-review-sample-pill">DEMO</span></div>
            <div className="product-review-featured-stars" aria-label={selectedReview.stars + " out of 5 stars"}>{"★".repeat(selectedReview.stars)}{"☆".repeat(5-selectedReview.stars)}</div>
            <h2>“{selectedReview.quote}”</h2>
            <p>This sample entry demonstrates how a customer review will appear on the POKHAR’S product page. Verified reviews can be shown here once customer review collection is enabled.</p>
            <div className="product-review-featured-footer"><span>Review {selected} of 8</span><Link href={"/products/" + encodeURIComponent(slug)}>Explore this flavour ↗</Link></div>
          </article>
          <div className="product-review-list-heading"><h3>All feedback</h3><span>Newest first</span></div>
          <div className="product-review-list">
            {reviews.map((review,index) => <Link className={"product-review-list-item" + (index + 1 === selected ? " is-selected" : "")} href={"/products/" + encodeURIComponent(slug) + "/reviews?review=" + (index + 1)} key={review.initials}>
              <span className="product-review-avatar">{review.initials}</span><div className="product-review-list-main"><div className="product-review-list-meta"><strong>A sample customer</strong><span>DEMO</span></div><div className="product-review-list-stars">{"★".repeat(review.stars)}{"☆".repeat(5-review.stars)}</div><p>{review.quote}</p><small>{review.detail} · Sample review {index + 1}</small></div><span className="product-review-list-chevron">›</span>
            </Link>)}
          </div>
        </section>
        <CommunityMediaGallery
          title="Customer photos and videos"
          media={[
            { src: "/images/Madhubani Roasted Makhana Jar Packaging-2.png", type: "image" },
            { src: "/images/Cream & Onion Makhana Jar Mockup-1.png", type: "image" },
            { src: "/images/pokhars_jar_transparent.png", type: "image" },
            { src: "/images/Madhubani Makhana Botanical Arrangement.png", type: "image" },
            { src: "/images/pokhars-campaign-art [Recovered].webp", type: "image" },
            { src: "/images/Rooted in Bihar Madhubani Sticker.png", type: "image" },
            { src: "/images/mithila-flower.png", type: "image" },
            { src: "/images/pokhars-brand-illustration.svg", type: "image" },
          ]}
        />
      </div>
      <footer className="site-footer" id="footer">
        <section className="footer-newsletter" aria-label="POKHAR’S newsletter">
          <div>
            <p className="footer-kicker">A little note from Bihar</p>
            <h2>Good things,<br /><span>straight to your inbox.</span></h2>
            <p>New flavours, fresh batches and little stories from our side of the map.</p>
          </div>
          <form className="footer-subscribe" action="mailto:officialpokhars@gmail.com" method="post" encType="text/plain">
            <label htmlFor="review-footer-email">Your email address</label>
            <div><input id="review-footer-email" type="email" name="email" placeholder="you@example.com" required /><button type="submit">SAY HELLO ↗</button></div>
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
            <div><strong>Need a hand?</strong><Link href="/shipping-policy">Shipping &amp; delivery</Link><Link href={"/products/" + encodeURIComponent(slug)}>Back to product ↑</Link></div>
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
