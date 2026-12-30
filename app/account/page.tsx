"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/auth/account-menu";
import { useAuth } from "@/components/auth/auth-provider";
import { getFirebaseAuth } from "@/lib/firebase/client";

const isDemoCatalogueMode = process.env.NEXT_PUBLIC_CATALOGUE_DEMO_MODE === "true";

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
  items: Array<{ productId: string; name: string; quantity: number; unitPricePaise: number; lineTotalPaise: number }>;
};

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
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Expired or unsuccessful demo checkout attempts remain in the database
  // for payment audit, but are separated from the customer's main order list.
  const isFailedDemoAttempt = (order: AccountOrder) =>
    order.demoOrder &&
    order.paymentStatus !== "paid" &&
    (["expired", "failed", "cancelled"].includes(order.status) || order.paymentStatus === "failed");
  const testAttempts = orders.filter(isFailedDemoAttempt);
  const visibleOrders = orders.filter((order) => !isFailedDemoAttempt(order));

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

      <section className="customer-account-content customer-account-dashboard">
        {authLoading ? (
          <div className="customer-account-empty">Checking your account…</div>
        ) : !user ? (
          <div className="customer-account-empty">
            <span className="customer-account-icon">P</span>
            <h2>Sign in to view your orders.</h2>
            <p>Your order history and saved delivery addresses are private to your POKHAR’S account.</p>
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
                <Link href="/account/addresses" className="customer-sidebar-link">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5z"/><path d="M9 21v-7h6v7"/></svg>
                  <span>My addresses</span>
                </Link>
                <a href="#order-history" className="customer-sidebar-link is-active" aria-current="page">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>
                  <span>My orders</span>
                </a>
              </nav>
            </aside>

            <section className="customer-orders-panel" id="order-history">
              <div className="customer-orders-panel-heading">
                <div>
                  <p className="section-kicker">Your snack journey</p>
                  <h1>Order history</h1>
                </div>
                <div className="customer-orders-actions">
                  <span>{visibleOrders.length} order{visibleOrders.length === 1 ? "" : "s"}</span>
                  <button type="button" className="customer-orders-refresh" disabled={ordersLoading} onClick={() => setRefreshKey((current) => current + 1)}>{ordersLoading ? "Refreshing…" : "Refresh status ↻"}</button>
                </div>
              </div>

              {isDemoCatalogueMode && (
                <div className="demo-store-banner customer-account-demo" role="note">
                  <strong>Demo store · Test payments only</strong>
                  <span>Sample products are for Razorpay Test Mode simulations. Demo orders are not dispatched and are excluded from live sales.</span>
                </div>
              )}
              {error && <p className="customer-account-error" role="alert">{error}</p>}
              {ordersLoading ? (
                <div className="customer-account-empty">Loading your orders…</div>
              ) : visibleOrders.length === 0 ? (
                <div className="customer-account-empty customer-orders-empty">
                  <span className="customer-account-icon">✳</span>
                  <h2>No orders yet</h2>
                  <p>Your POKHAR’S orders will appear here once you place your first order.</p>
                  <Link className="address-primary-button" href="/">Explore flavours ↗</Link>
                </div>
              ) : (
                <div className="customer-orders-list">
                  {visibleOrders.map((order) => {
                    const cancelled = ["cancelled", "refunded", "expired", "failed"].includes(order.status);
                    const displayStatus = order.demoOrder && order.paymentStatus === "paid" ? "Demo payment complete" : statusLabel(order.status);
                    return (
                      <article className="customer-order-card" key={order.id}>
                        <div className="customer-order-summary">
                          <span className={"customer-order-result-icon " + (cancelled ? "is-cancelled" : "is-success")} aria-hidden="true">
                            {cancelled ? "×" : "✓"}
                          </span>
                          <div className="customer-order-summary-copy">
                            <h2>{displayStatus}</h2>
                            <p>{money(order.totalPaise)} <span>·</span> {dateLabel(order.createdAt)}</p>
                            <small>Order {order.orderNumber}</small>
                          </div>
                          <span className={"customer-order-status-pill " + (cancelled ? "is-cancelled" : "is-success")}>{statusLabel(order.status)}</span>
                        </div>
                        {order.demoOrder && (
                          <div className="demo-store-banner customer-account-demo" role="note">
                            <strong>Demo test order · Not for delivery</strong>
                            <span>This payment is a test simulation only. No physical product will be packed or shipped.</span>
                          </div>
                        )}
                        <div className="customer-order-items">
                          {order.items.map((item, index) => (
                            <div className="customer-order-item" key={item.productId + "-" + index}>
                              <span className="customer-order-item-symbol" aria-hidden="true">✳</span>
                              <span className="customer-order-item-name">{item.name} <small>× {item.quantity}</small></span>
                              <strong>{money(item.lineTotalPaise)}</strong>
                            </div>
                          ))}
                        </div>
                        <details className="customer-order-details">
                          <summary><span>View order details</span><span aria-hidden="true">＋</span></summary>
                          <section className="customer-tracking">
                            <div className="customer-tracking-head"><span>{order.demoOrder ? "Test payment record" : "Delivery progress"}</span><strong>{order.demoOrder && order.paymentStatus === "paid" ? "Test payment captured" : statusLabel(order.status)}</strong></div>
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
                          <p className="customer-order-payment-note">{order.demoOrder ? "Demo test payment · No delivery" : order.paymentMode === "test" ? "Test payment" : order.paymentStatus.toUpperCase()}</p>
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
      <footer className="site-footer address-footer"><div className="footer-bottom"><span>© {new Date().getFullYear()} POKHAR’S. All rights reserved.</span><Link href="/">Back to shop ↑</Link></div></footer>
    </main>
  );
}
