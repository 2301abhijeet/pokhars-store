"use client";

import { LogoutConfirmButton } from "@/components/account/logout-confirmation";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/auth/account-menu";
import { useAuth } from "@/components/auth/auth-provider";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { subscribeToPublishedProducts } from "@/lib/firebase/catalogue";

type AccountOrder = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMode: "test" | "live";
  demoOrder: boolean;
  subtotalPaise: number;
  shippingPaise: number;
  shippingZoneName: string | null;
  deliveryMinDays: number | null;
  deliveryMaxDays: number | null;
  totalPaise: number;
  createdAt: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  statusHistory: Array<{ status: string; event?: string; note: string; occurredAt: string | null }>;
  items: Array<{ productId: string; name: string; quantity: number; unitPricePaise: number; lineTotalPaise: number; imageUrl?: string | null }>;
};


const samplePreviewOrders: AccountOrder[] = [
  {
    id: "sample-order-001", orderNumber: "PKH-DEMO-26001", status: "shipped", paymentStatus: "paid", paymentMode: "test", demoOrder: true,
    subtotalPaise: 49800, shippingPaise: 0, shippingZoneName: "Bihar · Standard delivery", deliveryMinDays: 2, deliveryMaxDays: 4, totalPaise: 49800,
    createdAt: "2026-12-27T10:30:00+05:30", carrier: "Delhivery", trackingNumber: "DEMO-PKH-26001", trackingUrl: null,
    statusHistory: [
      { status: "confirmed", event: "confirmed", note: "Your sample order has been confirmed.", occurredAt: "2026-12-27T10:30:00+05:30" },
      { status: "processing", event: "processing", note: "Your makhana is being packed.", occurredAt: "2026-12-28T09:15:00+05:30" },
      { status: "shipped", event: "shipped", note: "The sample parcel has been handed to the courier.", occurredAt: "2026-12-29T14:00:00+05:30" },
    ],
    items: [
      { productId: "roasted-makhana-cream-onion", name: "Roasted Makhana · Cream & Onion (83g)", quantity: 2, unitPricePaise: 14500, lineTotalPaise: 29000 },
      { productId: "roasted-makhana-peri-peri", name: "Roasted Makhana · Peri Peri (83g)", quantity: 1, unitPricePaise: 20800, lineTotalPaise: 20800 },
    ],
  },
  {
    id: "sample-order-002", orderNumber: "PKH-DEMO-26002", status: "delivered", paymentStatus: "paid", paymentMode: "test", demoOrder: true,
    subtotalPaise: 29000, shippingPaise: 0, shippingZoneName: "Gaya · Standard delivery", deliveryMinDays: 2, deliveryMaxDays: 3, totalPaise: 29000,
    createdAt: "2026-12-20T16:45:00+05:30", carrier: "Delhivery", trackingNumber: "DEMO-PKH-26002", trackingUrl: null,
    statusHistory: [
      { status: "confirmed", event: "confirmed", note: "Your sample order has been confirmed.", occurredAt: "2026-12-20T16:45:00+05:30" },
      { status: "processing", event: "processing", note: "Your order was packed with care.", occurredAt: "2026-12-21T11:00:00+05:30" },
      { status: "shipped", event: "shipped", note: "Your parcel is on the way.", occurredAt: "2026-12-22T08:30:00+05:30" },
      { status: "delivered", event: "delivered", note: "Sample delivery completed successfully.", occurredAt: "2026-12-24T13:20:00+05:30" },
    ],
    items: [
      { productId: "roasted-makhana-masala", name: "Roasted Makhana · Classic Masala (83g)", quantity: 2, unitPricePaise: 14500, lineTotalPaise: 29000 },
    ],
  },
  {
    id: "sample-order-003", orderNumber: "PKH-DEMO-26003", status: "processing", paymentStatus: "paid", paymentMode: "test", demoOrder: true,
    subtotalPaise: 43500, shippingPaise: 4000, shippingZoneName: "Outside Bihar · Standard delivery", deliveryMinDays: 4, deliveryMaxDays: 6, totalPaise: 47500,
    createdAt: "2026-12-30T12:10:00+05:30", carrier: null, trackingNumber: null, trackingUrl: null,
    statusHistory: [
      { status: "confirmed", event: "confirmed", note: "Your sample order has been confirmed.", occurredAt: "2026-12-30T12:10:00+05:30" },
      { status: "processing", event: "processing", note: "We are preparing your order.", occurredAt: "2026-12-31T09:00:00+05:30" },
    ],
    items: [
      { productId: "roasted-makhana-cream-onion", name: "Roasted Makhana · Cream & Onion (83g)", quantity: 3, unitPricePaise: 14500, lineTotalPaise: 43500 },
    ],
  },
];

function money(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format((paise || 0) / 100);
}

function dateLabel(value: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "Date unavailable";
}

function statusLabel(value: string) {
  const labels: Record<string, string> = {
    pending_payment: "Payment pending",
    confirmed: "Confirmed",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
    refunded: "Refunded",
    expired: "Expired",
    failed: "Payment failed",
  };
  return labels[value] ?? value.replace(/_/g, " ");
}

export default function AccountPage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showSampleOrders, setShowSampleOrders] = useState(false);
  const [isStagingPreview, setIsStagingPreview] = useState(false);
  const [productImages, setProductImages] = useState<Record<string, string>>({});
  const [productSlugs, setProductSlugs] = useState<Record<string, string>>({});

  useEffect(() => {
    setIsStagingPreview(window.location.hostname.endsWith("vercel.app") && window.location.hostname.startsWith("pokhars-store-"));
  }, []);

  useEffect(() => {
    try {
      return subscribeToPublishedProducts((catalogue) => {
        const images: Record<string, string> = {};
        const slugs: Record<string, string> = {};
        catalogue.forEach((product) => {
          if (product.slug) {
            slugs[product.id] = product.slug;
            slugs[product.slug] = product.slug;
            [product.name, product.flavour].forEach((key) => {
              const normalized = key.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
              if (normalized) slugs["name:" + normalized] = product.slug!;
            });
          }
          const image = product.imageUrl || product.imageUrls?.[0];
          if (image) {
            images[product.id] = image;
            if (product.slug) images[product.slug] = image;
            [product.name, product.flavour].forEach((key) => {
              const normalized = key.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
              if (normalized) images["name:" + normalized] = image;
            });
          }
        });
        setProductImages(images);
        setProductSlugs(slugs);
      }, () => {
        setProductImages({});
        setProductSlugs({});
      });
    } catch {
      setProductImages({});
      setProductSlugs({});
    }
  }, []);

  // Expired or unsuccessful demo checkout attempts remain in the database
  // for payment audit, but are separated from the customer's main order list.
  const isFailedDemoAttempt = (order: AccountOrder) =>
    order.demoOrder &&
    order.paymentStatus !== "paid" &&
    (["expired", "failed", "cancelled"].includes(order.status) || order.paymentStatus === "failed");
  const testAttempts = orders.filter(isFailedDemoAttempt);
  const visibleOrders = orders.filter((order) => !isFailedDemoAttempt(order));
  const displayedOrders = showSampleOrders ? samplePreviewOrders : visibleOrders;

  useEffect(() => {
    let active = true;
    if (authLoading) return () => { active = false; };
    if (!user) {
      setOrders([]);
      setOrdersLoading(false);
      return () => { active = false; };
    }

    setOrdersLoading(true);
    setError(null);
    void (async () => {
      try {
        const token = await getFirebaseAuth()?.currentUser?.getIdToken();
        if (!token) throw new Error("Your sign-in has expired. Please sign in again.");
        const response = await fetch("/api/account/orders", {
          headers: { authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const payload = await response.json().catch(() => ({})) as { orders?: AccountOrder[]; error?: string };
        if (!response.ok) throw new Error(payload.error || "Your orders could not be loaded.");
        if (active) setOrders(Array.isArray(payload.orders) ? payload.orders : []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Your orders could not be loaded.");
      } finally {
        if (active) setOrdersLoading(false);
      }
    })();

    return () => { active = false; };
  }, [user, authLoading, refreshKey]);

  return (
    <main className="site-shell customer-account-page">
      <div className="announcement"><span>Made in Bihar</span><b>✳</b><span>Your POKHAR’S account</span><b>✳</b><span>Snack happy</span></div>
      <header className="site-header customer-account-header">
        <Link className="brand" href="/" aria-label="POKHAR’S home">
          <span className="brand-mark">P</span><span className="brand-word">POKHAR’S</span><span className="brand-sub">MAKHANA WITH A MOOD</span>
        </Link>
        <nav className="customer-account-nav">
          <Link href="/account/addresses">Delivery addresses</Link>
          <Link href="/">Back to shop ↗</Link>
        </nav>
        <AccountMenu />
      </header>

      <style jsx global>{`
        .customer-orders-no-orders { min-height: 390px; justify-content: flex-start; padding: 28px 24px 30px; }
        .customer-orders-empty-art { width: min(100%, 560px); min-height: 165px; margin: 0 auto 18px; display: flex; align-items: center; justify-content: center; gap: clamp(18px, 4vw, 48px); }
        .customer-orders-empty-cart { display: block; width: min(42%, 220px); max-height: 165px; object-fit: contain; }
        .customer-orders-empty-message { display: block; width: min(48%, 265px); max-height: 145px; object-fit: contain; }
        .customer-orders-no-orders h2 { margin-top: 0; }
        @media (max-width: 600px) {
          .customer-orders-no-orders { min-height: 0; padding: 22px 14px 26px; }
          .customer-orders-empty-art { min-height: 120px; gap: 12px; margin-bottom: 16px; }
          .customer-orders-empty-cart { max-height: 120px; }
          .customer-orders-empty-message { max-height: 105px; }
        }
      `}</style>
      <section className="customer-account-content customer-account-dashboard">
        {authLoading ? (
          <div className="customer-account-empty">Checking your account…</div>
        ) : !user ? (
          <div className="customer-account-empty">
            <span className="customer-account-icon">P</span>
            <h2>Sign in to view your orders.</h2>
            <p>Your order history and saved delivery addresses are private to your POKHAR’S account.</p>
            <Link className="address-primary-button" href="/sign-in">SIGN IN / CREATE ACCOUNT ↗</Link>
          </div>
        ) : (
          <div className="customer-account-layout">
            <aside className="customer-account-sidebar" aria-label="Account navigation">
              <div className="customer-sidebar-identity">
                <span className="customer-sidebar-avatar">{(user.displayName || user.email || "P").slice(0, 1).toUpperCase()}</span>
                <strong>{user.displayName || "POKHAR’S customer"}</strong>
                <small>{user.phoneNumber || user.email || "Signed in to POKHAR’S"}</small>
              </div>
              <nav className="customer-sidebar-nav">
                <Link href="/account/profile" className="customer-sidebar-link">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><circle cx="12" cy="12" r="9"/></svg>
                  <span>My Profile</span>
                </Link>
                <Link href="/account/addresses" className="customer-sidebar-link">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg>
                  <span>My addresses</span>
                </Link>
                <a href="#order-history" className="customer-sidebar-link is-active" aria-current="page">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>
                  <span>My orders</span>
                </a>
                <Link href="/account/coupons" className="customer-sidebar-link">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M10.5 9h6M10.5 12h6"/></svg>
                  <span>Coupon</span>
                </Link>
                <Link href="/account/privacy" className="customer-sidebar-link">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
                  <span>Account privacy</span>
                </Link>
                <LogoutConfirmButton onConfirm={signOut} />
              </nav>
            </aside>

            <section className="customer-orders-panel" id="order-history">
              <div className="customer-orders-panel-heading">
                <div>
                  <p className="section-kicker">Your snack journey</p>
                  <h1>Order history</h1>
                </div>
                <div className="customer-orders-actions">
                  <span>{showSampleOrders ? samplePreviewOrders.length : visibleOrders.length} order{(showSampleOrders ? samplePreviewOrders.length : visibleOrders.length) === 1 ? "" : "s"}</span>
                  {isStagingPreview && <button type="button" className="customer-orders-refresh" onClick={() => setShowSampleOrders((current) => !current)}>{showSampleOrders ? "Hide sample orders" : "Show sample orders"}</button>}
                  <button type="button" className="customer-orders-refresh" disabled={ordersLoading} onClick={() => setRefreshKey((current) => current + 1)}>{ordersLoading ? "Refreshing…" : "Refresh status ↻"}</button>
                </div>
              </div>

              {error && <p className="customer-account-error" role="alert">{error}</p>}
              {ordersLoading ? (
                <div className="customer-account-empty">Loading your orders…</div>
              ) : displayedOrders.length === 0 ? (
                <div className="customer-account-empty customer-orders-empty customer-orders-no-orders">
                  <div className="customer-orders-empty-art" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="customer-orders-empty-cart" src="/images/Madhubani%20Folk%20Art%20Cart%20(1).png" alt="" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="customer-orders-empty-message" src="/images/%E0%A4%85%E0%A4%96%E0%A4%A8%20%E0%A4%85%E0%A4%B9%E0%A4%BE%E0%A4%81%E0%A4%95%20%E0%A4%95%E0%A4%BE%E0%A4%B0%E0%A5%8D%E0%A4%9F%20%E0%A4%96%E0%A4%BE%E0%A4%B2%E0%A5%80%20%E0%A4%85%E0%A4%9B%E0%A4%BF%20(1).png" alt="" />
                  </div>
                  <h2>No orders yet</h2>
                  <p>Your POKHAR’S orders will appear here once you place your first order.</p>
                  <Link className="address-primary-button" href="/">Explore flavours ↗</Link>
                </div>
              ) : (
                <div className="customer-orders-list">
                  {displayedOrders.map((order) => {
                    const cancelled = ["cancelled", "refunded", "expired", "failed"].includes(order.status);
                    const displayStatus = order.status === "shipped" ? "On the way" : order.status === "delivered" ? "Delivered" : order.status === "processing" ? "Preparing your order" : statusLabel(order.status);
                    return (
                      <article className="customer-order-card" key={order.id}>
                        <div className="customer-order-summary">
                          <span className={"customer-order-result-icon " + (cancelled ? "is-cancelled" : "is-success")} aria-hidden="true">
                            {cancelled ? "×" : "✓"}
                          </span>
                          <div className="customer-order-summary-copy">
                            <h2>{displayStatus}</h2>
                            <p>{money(order.totalPaise)} <span>·</span> {dateLabel(order.createdAt)}</p>
                          </div>
                          <span className={"customer-order-status-pill " + (cancelled ? "is-cancelled" : "is-success")}>{statusLabel(order.status)}</span>
                        </div>
                        <div className="customer-order-items">
                          {order.items.map((item, index) => (
                            <div className="customer-order-item" key={item.productId + "-" + index}>
                              {(() => {
                                const itemName = item.name.replace(/^Roasted Makhana · /i, "").replace(/\s*\(\d+g\).*$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
                                const fuzzyImage = Object.entries(productImages).find(([key]) => {
                                  if (!key.startsWith("name:")) return false;
                                  const catalogueName = key.slice(5);
                                  return catalogueName.includes(itemName) || itemName.includes(catalogueName);
                                })?.[1];
                                const image = item.imageUrl || productImages[item.productId] || productImages["name:" + itemName] || fuzzyImage;
                                const fuzzySlug = Object.entries(productSlugs).find(([key]) => {
                                  if (!key.startsWith("name:")) return false;
                                  const catalogueName = key.slice(5);
                                  return catalogueName.includes(itemName) || itemName.includes(catalogueName);
                                })?.[1];
                                const slug = productSlugs[item.productId] || productSlugs["name:" + itemName] || fuzzySlug || item.productId;
                                return (
                                  <Link className="customer-order-product-link" href={"/products/" + slug} aria-label={"View " + item.name}>
                                    {image ? <img className="customer-order-item-image" src={image} alt={item.name} loading="lazy" /> : <span className="customer-order-item-symbol" aria-hidden="true">✳</span>}
                                    <span className="customer-order-item-name">{item.name} <small>× {item.quantity}</small></span>
                                  </Link>
                                );
                              })()}
                              <strong>{money(item.lineTotalPaise)}</strong>
                            </div>
                          ))}
                        </div>
                        <details className="customer-order-details">
                          <summary><span>Order details</span><span aria-hidden="true">→</span></summary>
                          <section className="customer-tracking">
                            <div className="customer-tracking-head"><span>Delivery progress</span><strong>{statusLabel(order.status)}</strong></div>
                            {cancelled ? (
                              <p className="customer-tracking-note">This order is {statusLabel(order.status).toLowerCase()}.</p>
                            ) : (
                              <ol className="customer-tracking-steps">
                                {(["confirmed", "processing", "shipped", "delivered"] as const).map((step, index) => {
                                  const steps = ["confirmed", "processing", "shipped", "delivered"];
                                  const currentIndex = steps.indexOf(order.status);
                                  const done = currentIndex >= index;
                                  return <li className={done ? "is-complete" : ""} key={step}><span className="customer-tracking-step-dot">{done ? "✓" : index + 1}</span><span>{statusLabel(step)}</span></li>;
                                })}
                              </ol>
                            )}
                            {(order.shippingZoneName || order.deliveryMinDays !== null || order.shippingPaise > 0) && (
                              <div className="customer-tracking-carrier">
                                {order.shippingZoneName && <div><span>Delivery zone</span><strong>{order.shippingZoneName}</strong></div>}
                                <div><span>Shipping charge</span><strong>{money(order.shippingPaise)}</strong></div>
                                {order.deliveryMinDays !== null && order.deliveryMaxDays !== null && <div><span>Estimated delivery</span><strong>{order.deliveryMinDays}–{order.deliveryMaxDays} days</strong></div>}
                              </div>
                            )}
                            {(order.carrier || order.trackingNumber) && (
                              <div className="customer-tracking-carrier">
                                <div><span>Courier</span><strong>{order.carrier || "Courier partner"}</strong></div>
                                <div><span>Tracking number</span><strong>{order.trackingNumber || "Pending"}</strong></div>
                                {order.trackingUrl && <a href={order.trackingUrl} target="_blank" rel="noreferrer">Track shipment ↗</a>}
                              </div>
                            )}
                            {order.statusHistory.length > 0 && (
                              <div className="customer-tracking-history">
                                {order.statusHistory.slice().reverse().map((event, index) => (
                                  <div key={event.status + "-" + event.occurredAt + "-" + index}>
                                    <span className="customer-history-dot" />
                                    <div><strong>{event.event === "tracking_updated" ? "Tracking details updated" : statusLabel(event.status)}</strong>{event.note && <p>{event.note}</p>}<small>{dateLabel(event.occurredAt)}</small></div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </section>
                          <div className="customer-order-details-total"><span>Order total</span><strong>{money(order.totalPaise)}</strong></div>
                          <p className="customer-order-payment-note">{order.paymentStatus === "paid" ? "Payment successful" : statusLabel(order.paymentStatus)}</p>
                        </details>
                      </article>
                    );
                  })}
                </div>
              )}

              {testAttempts.length > 0 && (
                <details className="customer-test-attempts">
                  <summary><span><strong>Test attempts</strong><small>Expired or unsuccessful demo checkouts · kept for your records</small></span><span className="customer-test-attempt-count">{testAttempts.length}</span></summary>
                  <div className="customer-test-attempt-list">
                    {testAttempts.map((order) => (
                      <article className="customer-test-attempt" key={order.id}>
                        <div className="customer-test-attempt-top"><div><span className="customer-order-kicker">Test order</span><strong>{order.orderNumber}</strong><small>{dateLabel(order.createdAt)}</small></div><span className="customer-test-attempt-status">{statusLabel(order.status)}</span></div>
                        <div className="customer-test-attempt-items">{order.items.map((item, index) => <span key={item.productId + "-attempt-" + index}>{item.name} × {item.quantity}</span>)}</div>
                        <div className="customer-test-attempt-bottom"><span>Not charged · No delivery · Stock unchanged</span><strong>{money(order.totalPaise)}</strong></div>
                      </article>
                    ))}
                  </div>
                </details>
              )}
            </section>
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
            <label htmlFor="account-footer-email">Your email address</label>
            <div><input id="account-footer-email" type="email" name="email" placeholder="you@example.com" required /><button type="submit">SAY HELLO ↗</button></div>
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
            <div className="footer-socials"><a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.youtube.com/" target="_blank" rel="noreferrer">YouTube</a></div>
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
