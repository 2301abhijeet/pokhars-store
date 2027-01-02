"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import Link from "next/link";
import { ShippingChecker } from "@/components/store/shipping-checker";
import type { Product } from "@/lib/products";
import { subscribeToPublishedProducts } from "@/lib/firebase/catalogue";
import { AccountMenu } from "@/components/auth/account-menu";
import { useAuth } from "@/components/auth/auth-provider";
import { subscribeToCustomerAddresses, type CustomerAddress } from "@/lib/firebase/addresses";
import { getFirebaseAuth } from "@/lib/firebase/client";
import {
  mergeGuestCartIntoCloud,
  saveCloudCartItem,
  subscribeToCloudCart,
  type CartQuantities,
} from "@/lib/firebase/cart";

const isDemoCatalogueMode = process.env.NEXT_PUBLIC_CATALOGUE_DEMO_MODE === "true";

type HomepageAdvertisement = { id: string; imageUrl: string; sortOrder: number };
type FeaturedCarouselItem = { type: "product"; id: string; product: Product } | { type: "advertisement"; id: string; imageUrl: string };
type Filter = "All" | "Classic" | "Masala" | "Fresh" | "Cheesy" | "Premium";
type Cart = CartQuantities;
type CheckoutConfig = { enabled: boolean; mode: "test" | null; keyId: string; shippingPaise: number; livePaymentsEnabled: false; demoMode: boolean; demoCheckout: boolean };
type RazorpayPaymentResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type PendingPayment = { orderId: string; response: RazorpayPaymentResponse };
type AppliedCoupon = { code: string; discountPaise: number };
type RazorpayOptions = {
  key: string; amount: number; currency: string; name: string; description: string; order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  config?: {
    display: {
      blocks: Record<string, { name: string; instruments: Array<{ method: string; flows?: string[]; apps?: string[] }> }>;
      sequence: string[];
      preferences: { show_default_blocks: boolean };
    };
  };
  handler: (response: RazorpayPaymentResponse) => void | Promise<void>;
  modal: { ondismiss: () => void };
};
type RazorpayInstance = { open: () => void; on: (event: string, callback: (event: { error?: { description?: string } }) => void) => void };

function loadRazorpayCheckout(): Promise<boolean> {
  const razorpayWindow = window as typeof window & { Razorpay?: new (options: RazorpayOptions) => RazorpayInstance };
  if (razorpayWindow.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.getElementById("razorpay-checkout-script") as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(razorpayWindow.Razorpay));
    script.onerror = () => resolve(false);
    if (!existing) document.body.appendChild(script);
  });
}

const heroes = [
  { role: "The Pond Keepers", title: "Guardians of the Makhana Ponds", copy: "They care for the ponds through changing seasons, creating the conditions makhana needs to grow. Their patience is where every harvest begins." },
  { role: "The Makhana Farmers", title: "Growers Rooted in Bihar", copy: "With generations of local knowledge, farmers nurture the makhana crop and protect a tradition that is deeply connected to Bihar." },
  { role: "The Harvesters", title: "The Hands Behind Every Harvest", copy: "Harvesting makhana takes skill, strength and dedication. We celebrate the people whose hard work brings this special ingredient from pond to plate." },
  { role: "The Seed Selectors", title: "Care in Every Little Detail", copy: "Careful selection and sorting help preserve the quality of each batch. Their attention makes every little fox nut count." },
  { role: "The Local Processors", title: "Turning Harvest into Crunch", copy: "Local expertise and careful processing help transform the harvest into the makhana snack we all love." },
  { role: "The Bihar Community", title: "A Tradition Shared by Many", copy: "Behind this superfood is a wider community of growers, families and skilled hands. POKHAR’S is proud to celebrate them all." },
];

const filters: Filter[] = ["All", "Classic", "Masala", "Fresh", "Cheesy", "Premium"];

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPricePaise(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value / 100);
}

export default function HomePage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [featuredPaused, setFeaturedPaused] = useState(false);
  const [homepageAdvertisements, setHomepageAdvertisements] = useState<HomepageAdvertisement[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.visibilityState !== "visible") return;
    const timer = window.setTimeout(() => {
      setHeroIndex((current) => (current + 1) % heroes.length);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [heroIndex]);
  const [comboSize, setComboSize] = useState(2);
  const [comboSelection, setComboSelection] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [cartReady, setCartReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const offersNavRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!offersOpen) return;
    function handleOutsideInteraction(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !offersNavRef.current?.contains(target)) {
        setOffersOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOffersOpen(false);
    }
    document.addEventListener("pointerdown", handleOutsideInteraction);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideInteraction);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [offersOpen]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/advertisements", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : [])
      .then((data: unknown) => {
        if (Array.isArray(data)) setHomepageAdvertisements(data.filter((item): item is HomepageAdvertisement =>
          Boolean(item && typeof item === "object" &&
            typeof (item as HomepageAdvertisement).id === "string" &&
            typeof (item as HomepageAdvertisement).imageUrl === "string" &&
            /^https:\/\/\S+$/i.test((item as HomepageAdvertisement).imageUrl)
          )));
      })
      .catch(() => { /* The product carousel remains available if ads cannot load. */ });
    return () => controller.abort();
  }, []);
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [cloudCartReady, setCloudCartReady] = useState(false);
  const [cartSyncError, setCartSyncError] = useState<string | null>(null);
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [checkoutConfig, setCheckoutConfig] = useState<CheckoutConfig | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [pendingPayment, setPendingPayment] = useState<PendingPayment | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [animatingCartId, setAnimatingCartId] = useState<string | null>(null);
  const [cartSuccessIds, setCartSuccessIds] = useState<string[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const cartRef = useRef<Cart>({});
  cartRef.current = cart;

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeToPublishedProducts(
        (nextProducts) => {
          setFirestoreProducts(nextProducts);
          setCatalogueError(null);
        },
        (cause) => setCatalogueError(cause.message || "Live product catalogue could not be loaded."),
      );
    } catch (cause) {
      setCatalogueError(cause instanceof Error ? cause.message : "Live product catalogue could not be loaded.");
    }
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("pokhars-cart-v1");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setCart(parsed as Cart);
        }
      }
    } catch {
      window.localStorage.removeItem("pokhars-cart-v1");
    }
    setCartReady(true);
  }, []);

  // Product detail pages can send shoppers back here with their bag ready to open.
  useEffect(() => {
    if (!cartReady || authLoading || (user && !cloudCartReady)) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("openBag") !== "1") return;
    setCartOpen(true);
    url.searchParams.delete("openBag");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [cartReady, authLoading, user, cloudCartReady]);

  // Keep guest carts on this device. Once authenticated, Firestore is the source of truth.
  useEffect(() => {
    if (cartReady && !authLoading && !user) {
      window.localStorage.setItem("pokhars-cart-v1", JSON.stringify(cart));
    }
  }, [cart, cartReady, authLoading, user]);

  // Merge any guest cart into the customer's cloud cart, then subscribe to
  // Firestore so updates made on another signed-in device appear here too.
  useEffect(() => {
    if (!cartReady || authLoading) return;

    if (!user) {
      setCloudCartReady(false);
      setCartSyncError(null);
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | null = null;
    setCloudCartReady(false);
    setCartSyncError(null);

    void (async () => {
      try {
        const guestCart = cartRef.current;
        await mergeGuestCartIntoCloud(user.uid, guestCart);
        if (!active) return;

        window.localStorage.removeItem("pokhars-cart-v1");
        unsubscribe = subscribeToCloudCart(
          user.uid,
          (nextCart) => {
            if (!active) return;
            setCart(nextCart);
            setCloudCartReady(true);
            setCartSyncError(null);
          },
          (cause) => {
            if (!active) return;
            setCartSyncError(cause.message || "Your cloud cart could not be loaded.");
          },
        );
      } catch (cause) {
        if (!active) return;
        setCartSyncError(
          cause instanceof Error ? cause.message : "Your cloud cart could not be synced.",
        );
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [cartReady, authLoading, user]);

  useEffect(() => {
    if (!cartOpen || !user) {
      setSavedAddresses([]);
      setSelectedAddressId("");
      return;
    }
    let active = true;
    try {
      const unsubscribe = subscribeToCustomerAddresses(user.uid, (addresses) => {
        if (!active) return;
        setSavedAddresses(addresses);
        setSelectedAddressId((current) => current && addresses.some((address) => address.id === current)
          ? current
          : addresses.find((address) => address.isDefault)?.id ?? addresses[0]?.id ?? "");
      }, (cause) => {
        if (active) setCheckoutError(cause.message || "Saved delivery addresses could not be loaded.");
      });
      return () => { active = false; unsubscribe(); };
    } catch (cause) {
      setCheckoutError(cause instanceof Error ? cause.message : "Saved delivery addresses could not be loaded.");
    }
    return () => { active = false; };
  }, [cartOpen, user]);

  useEffect(() => {
    if (!cartOpen || !user) return;
    let active = true;
    void fetch("/api/checkout/config", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Checkout settings could not be loaded.");
        return response.json() as Promise<CheckoutConfig>;
      })
      .then((config) => { if (active) setCheckoutConfig(config); })
      .catch((cause: unknown) => {
        if (active) setCheckoutError(cause instanceof Error ? cause.message : "Checkout settings could not be loaded.");
      });
    return () => { active = false; };
  }, [cartOpen, user]);

  // Only products with complete, verified publish details are returned by the
  // Firestore catalogue. Never fall back to demonstration SKUs in production.
  const catalogueProducts = firestoreProducts;
  const hasLiveCatalogue = firestoreProducts.length > 0;
  const catalogueMessage = isDemoCatalogueMode
    ? "DEMO CATALOGUE · TEST PAYMENTS ONLY · NO DELIVERY"
    : hasLiveCatalogue
      ? "LIVE CATALOGUE · FIRESTORE CONNECTED"
    : catalogueError
      ? "LIVE CATALOGUE TEMPORARILY UNAVAILABLE"
      : "OUR APPROVED FLAVOUR CATALOGUE IS BEING PREPARED";

  // Keep exactly one product card in the featured carousel. Additional slides
  // are supplied exclusively by active homepage advertisements from the admin panel.
  const featuredProducts = useMemo(() => {
    const tagged = catalogueProducts.filter((product) => Boolean(product.tag));
    return (tagged.length ? tagged : catalogueProducts).slice(0, 1);
  }, [catalogueProducts]);

  const featuredCarouselItems = useMemo<FeaturedCarouselItem[]>(() => [
    ...featuredProducts.map((product) => ({ type: "product" as const, id: product.id, product })),
    ...homepageAdvertisements.map((advertisement) => ({ type: "advertisement" as const, id: advertisement.id, imageUrl: advertisement.imageUrl })),
  ], [featuredProducts, homepageAdvertisements]);

  useEffect(() => {
    if (featuredPaused || featuredCarouselItems.length < 2) return;
    const timer = window.setInterval(() => {
      setFeaturedIndex((current) => (current + 1) % featuredCarouselItems.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [featuredPaused, featuredCarouselItems.length]);

  useEffect(() => {
    if (featuredIndex >= featuredCarouselItems.length) setFeaturedIndex(0);
  }, [featuredIndex, featuredCarouselItems.length]);

  const visibleProducts = useMemo(
    () => filter === "All" ? catalogueProducts : catalogueProducts.filter((product) => product.category === filter),
    [filter, catalogueProducts],
  );
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const cartItems = catalogueProducts.filter((product) => (cart[product.id] ?? 0) > 0);
  const subtotal = cartItems.reduce(
    (sum, product) => sum + product.price * (cart[product.id] ?? 0),
    0,
  );
  const cartWeightGrams = cartItems.reduce(
    (sum, product) => sum + (Number(product.weightGrams) || 0) * (cart[product.id] ?? 0),
    0,
  );
  const subtotalPaise = Math.round(subtotal * 100);
  const couponDiscountPaise = appliedCoupon?.discountPaise ?? 0;
  const cartTotalPaise = Math.max(0, subtotalPaise - couponDiscountPaise);
  const cartIsBusy = Boolean(user) && !cloudCartReady;

  useEffect(() => {
    if (appliedCoupon) {
      setAppliedCoupon(null);
      setCouponError("Your bag changed. Apply the coupon again to refresh the discount.");
    }
  // A coupon quote is tied to the precise cart subtotal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  function commitCartChange(next: Cart) {
    const previous = cartRef.current;
    cartRef.current = next;
    setCart(next);

    if (user && cloudCartReady) {
      setCartSyncError(null);
      for (const productId of Object.keys(previous)) {
        if (!(productId in next)) {
          void saveCloudCartItem(user.uid, productId, 0).catch((cause: unknown) => {
            setCartSyncError(cause instanceof Error ? cause.message : "Cart update failed.");
          });
        }
      }
      for (const [productId, quantity] of Object.entries(next)) {
        if (previous[productId] !== quantity) {
          void saveCloudCartItem(user.uid, productId, quantity).catch((cause: unknown) => {
            setCartSyncError(cause instanceof Error ? cause.message : "Cart update failed.");
          });
        }
      }
    }
  }

  function addToCart(id: string, openCart = true) { 
  const current = cartRef.current;
  const quantity = current[id] ?? 0;
  function addToCart(id: string, openCart = true) {
  const current = cartRef.current;
  const quantity = current[id] ?? 0;

  if (quantity >= 20) {
    setCartSyncError("Maximum 20 packs per flavour can be added to the bag.");
    if (openCart) setCartOpen(true);
    return;
  }

  commitCartChange({ ...current, [id]: quantity + 1 });

  if (openCart) setCartOpen(true);
}

  commitCartChange({ ...current, [id]: quantity + 1 });
  if (openCart) setCartOpen(true);
}

function handleAnimatedAddToCart(productId: string) {
  if (animatingCartId !== null) return;

  setAnimatingCartId(productId);
  setCartSuccessIds((current) =>
  current.filter((id) => id !== productId)
);

  addToCart(productId, false);

  window.setTimeout(() => {
    setAnimatingCartId(null);
   setCartSuccessIds((current) =>
  current.includes(productId) ? current : [...current, productId]
);
  }, 1000);
}


  function changeQuantity(id: string, amount: number) {
    const next = { ...cartRef.current };
    const quantity = (next[id] ?? 0) + amount;
    if (quantity <= 0) delete next[id];
    else next[id] = Math.min(quantity, 20);
    commitCartChange(next);
  }

  async function applyCoupon() {
    setCouponError(null);
    if (!user) {
      setCouponError("Sign in before applying a coupon.");
      return;
    }
    if (!couponInput.trim()) {
      setCouponError("Enter a coupon code.");
      return;
    }
    setCouponBusy(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/store/coupons/validate", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: couponInput.trim().toUpperCase(), subtotalPaise }),
      });
      const payload = await response.json().catch(() => ({})) as { code?: string; discountPaise?: number; error?: string };
      if (!response.ok || !payload.code || !Number.isSafeInteger(payload.discountPaise)) throw new Error(payload.error || "This coupon could not be applied.");
      setAppliedCoupon({ code: payload.code, discountPaise: Number(payload.discountPaise) });
      setCouponInput(payload.code);
    } catch (cause) {
      setAppliedCoupon(null);
      setCouponError(cause instanceof Error ? cause.message : "This coupon could not be applied.");
    } finally {
      setCouponBusy(false);
    }
  }

  async function verifyPayment(orderId: string, response: RazorpayPaymentResponse) {
    if (!user) throw new Error("Sign in again to verify this payment.");
    const token = await user.getIdToken();
    const result = await fetch("/api/checkout/verify-payment", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId, ...response }),
    });
    const payload = await result.json().catch(() => ({})) as { status?: string; message?: string; orderNumber?: string; error?: string };
    if (payload.status === "paid") {
      setPendingPayment(null);
      setCheckoutMessage(checkoutConfig?.demoCheckout
        ? `Demo test payment confirmed for ${payload.orderNumber || "your order"}. No real money was taken and no product will be shipped.`
        : `Test payment confirmed for ${payload.orderNumber || "your order"}. No real payment was taken.`);
      setCheckoutError(null);
      commitCartChange({});
      return;
    }
    if (payload.status === "processing") {
      setCheckoutMessage(payload.message || "Payment is still processing. Check again in a moment.");
      return;
    }
    if (payload.status === "failed") {
      setPendingPayment(null);
      setCheckoutMessage(null);
      throw new Error(payload.message || "The test payment failed. You can try again.");
    }
    if (!result.ok) throw new Error(payload.message || payload.error || "Payment could not be verified yet. Please check again.");
    throw new Error(payload.message || "Test payment did not complete.");
  }

  async function startCheckout() {
    setCheckoutError(null);
    setCheckoutMessage(null);
    if (!user) {
      try { await signInWithGoogle(); } catch (cause) {
        setCheckoutError(cause instanceof Error ? cause.message : "Please sign in to continue.");
      }
      return;
    }
    if (!checkoutConfig?.enabled || checkoutConfig.mode !== "test") {
      setCheckoutError("Test checkout is not configured yet. Live payments are disabled.");
      return;
    }
    if (!hasLiveCatalogue || !selectedAddressId || cartItems.length === 0) {
      setCheckoutError("Choose a saved address and make sure the live catalogue is available.");
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setCheckoutError("Sign-in is not available right now.");
      return;
    }
    setCheckoutBusy(true);
    try {
      const token = await user.getIdToken();
      const created = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          addressId: selectedAddressId,
          requestId: crypto.randomUUID(),
          couponCode: appliedCoupon?.code ?? null,
          items: cartItems.map((product) => ({ productId: product.id, quantity: cart[product.id] })),
        }),
      });
      const order = await created.json().catch(() => ({})) as {
        orderId?: string; orderNumber?: string; razorpayOrderId?: string; amount?: number; currency?: string; keyId?: string; error?: string;
      };
      if (!created.ok || !order.orderId || !order.razorpayOrderId || !order.keyId || !order.amount) {
        throw new Error(order.error || "A test order could not be created. Refresh your bag and try again.");
      }
      const loaded = await loadRazorpayCheckout();
      const razorpayWindow = window as typeof window & { Razorpay?: new (options: RazorpayOptions) => RazorpayInstance };
      if (!loaded || !razorpayWindow.Razorpay) throw new Error("The test payment window could not be loaded. Your unpaid test order will expire automatically after 30 minutes.");
      const address = savedAddresses.find((item) => item.id === selectedAddressId)!;
      const checkout = new razorpayWindow.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "POKHAR'S",
        description: checkoutConfig.demoCheckout ? "DEMO TEST ORDER · no delivery" : "Test checkout · no real charge",
        order_id: order.razorpayOrderId,
        prefill: { name: address.recipientName, email: user.email || "", contact: address.phone },
        theme: { color: "#ffd45a" },
        config: {
          display: {
            blocks: {
              upiTest: {
                name: "UPI Test Payment",
                // Razorpay Test Mode simulates UPI using test VPAs such as
                // success@razorpay and failure@razorpay. QR/Intent are Live
                // Mode flows and must be enabled separately by Razorpay.
                instruments: [{ method: "upi", flows: ["collect"] }],
              },
            },
            sequence: ["block.upiTest"],
            preferences: { show_default_blocks: true },
          },
        },
        handler: async (response) => {
          setPendingPayment({ orderId: order.orderId!, response });
          try { await verifyPayment(order.orderId!, response); }
          catch (cause) { setCheckoutError(cause instanceof Error ? cause.message : "Payment verification is pending."); }
        },
        modal: { ondismiss: () => setCheckoutMessage("The payment window closed. Any unpaid test order will expire automatically.") },
      });
      checkout.on("payment.failed", (event) => {
        setCheckoutError(event.error?.description || "The test payment did not complete. You can try again.");
      });
      checkout.open();
    } catch (cause) {
      setCheckoutError(cause instanceof Error ? cause.message : "Checkout could not be started.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function checkPaymentAgain() {
    if (!pendingPayment) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try { await verifyPayment(pendingPayment.orderId, pendingPayment.response); }
    catch (cause) { setCheckoutError(cause instanceof Error ? cause.message : "Payment verification is pending."); }
    finally { setCheckoutBusy(false); }
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
    setOffersOpen(false);
  }

  return (
    <main className="site-shell">
      <div className="announcement">
        
            <span>Made in Bihar</span>
            <img src="/images/mithila-flower.png" alt="" className="announcement-flower" />
            <span>Big Crunch Energy</span>
            <img src="/images/mithila-flower.png" alt="" className="announcement-flower" />
            <span>Snack Happy</span>

      </div>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="POKHAR'S home">
          <span className="brand-mark">P</span>
          <span className="brand-word">POKHAR’S</span>
          <span className="brand-sub">MAKHANA WITH A MOOD</span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>

        <nav className={mobileMenuOpen ? "main-nav is-open" : "main-nav"}>
          <a href="#flavours" onClick={closeMobileMenu}>Flavours</a>
          <Link href="/our-story" onClick={closeMobileMenu}>Our Story</Link>
          <Link href="/contact" onClick={closeMobileMenu}>Contact</Link>
          <div ref={offersNavRef} className={offersOpen ? "offers-nav is-open" : "offers-nav"}>
            <button
              className="offers-nav-trigger"
              type="button"
              aria-expanded={offersOpen}
              aria-controls="offers-nav-dropdown"
              onClick={() => setOffersOpen((open) => !open)}
            >
              Offers <span className="offers-nav-chevron" aria-hidden="true">⌄</span>
            </button>
            {offersOpen && (
              <div className="offers-nav-dropdown" id="offers-nav-dropdown">
                <strong>Offers</strong>
                <Link href="/account/coupons" onClick={closeMobileMenu}>Coupons</Link>
              </div>
            )}
          </div>
        </nav>

        <AccountMenu />
        <button className="cart-trigger" type="button" onClick={() => setCartOpen(true)}>
          <span>Your bag</span><span className="cart-count">{cartCount}</span>
        </button>
      </header>

      {featuredCarouselItems.length > 0 && (
        <section className="featured-showcase" aria-label="Featured POKHAR'S products and advertisements">
          <div className="featured-showcase-inner">
            <img className="featured-floral featured-floral-left" src="https://raw.githubusercontent.com/2301abhijeet/pokhars-store/feature/scroll-driven-cinematic-hero/public/images/pokhars-floral-art.webp" alt="" aria-hidden="true" />
            <img className="featured-floral featured-floral-right" src="https://raw.githubusercontent.com/2301abhijeet/pokhars-store/feature/scroll-driven-cinematic-hero/public/images/pokhars-floral-art.webp" alt="" aria-hidden="true" />
            {(() => {
              const item = featuredCarouselItems[featuredIndex % featuredCarouselItems.length];
              if (item.type === "advertisement") {
                return (
                  <div className="featured-slide featured-ad-slide" key={item.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="featured-ad-image" src={item.imageUrl} alt="POKHAR'S advertisement" />
                  </div>
                );
              }
              const product = item.product;
              return (
                <div className="featured-slide" key={product.id}>
                  <div className="featured-slide-visual" style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>
                    <div
                      className="featured-product-stage"
                      onPointerMove={(event) => {
                        if (event.pointerType !== "mouse") return;
                        const bounds = event.currentTarget.getBoundingClientRect();
                        const x = (event.clientX - bounds.left) / bounds.width;
                        const y = (event.clientY - bounds.top) / bounds.height;
                        event.currentTarget.style.setProperty("--product-tilt-x", ((0.5 - y) * 7).toFixed(2) + "deg");
                        event.currentTarget.style.setProperty("--product-tilt-y", ((x - 0.5) * 9).toFixed(2) + "deg");
                        event.currentTarget.style.setProperty("--product-shift-x", ((x - 0.5) * 10).toFixed(2) + "px");
                        event.currentTarget.style.setProperty("--product-shift-y", ((y - 0.5) * -8).toFixed(2) + "px");
                      }}
                      onPointerLeave={(event) => {
                        event.currentTarget.style.setProperty("--product-tilt-x", "0deg");
                        event.currentTarget.style.setProperty("--product-tilt-y", "0deg");
                        event.currentTarget.style.setProperty("--product-shift-x", "0px");
                        event.currentTarget.style.setProperty("--product-shift-y", "0px");
                      }}
                    >
                      {/* Decorative transparent botanical layer; product artwork remains admin-controlled. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="featured-product-leaves" src="/images/Madhubani%20Makhana%20Botanical%20Arrangement.png" alt="" aria-hidden="true" />
                      <div className="featured-product-float">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img className="featured-product-image" src={product.imageUrl || "/images/Madhubani%20Roasted%20Makhana%20Jar%20Packaging-2.png"} alt={product.name + " makhana pack"} />
                      </div>
                    </div>
                    {product.tag && <span className="featured-slide-tag">{product.tag}</span>}
                  </div>
                  <div className="featured-slide-copy">
                    <p className="featured-slide-eyebrow">A Little Crunch. A lot of Love.</p>
                    <h2>{product.name}</h2>
                    <p>{product.tagline || product.note}</p>
                    <div className="featured-slide-buy">
                      <strong>{formatPrice(product.price)}</strong>
                      <span>{product.weight}</span>
                      <Link href={"/products/" + encodeURIComponent(product.slug || product.id)} className="featured-view-link">Discover Flavour ↗</Link>
                      <button
                        type="button"
                        className="featured-add-button"
                        disabled={cartIsBusy}
                        onClick={() => {
                          if (cartSuccessIds.includes(product.id)) { setCartOpen(true); return; }
                          handleAnimatedAddToCart(product.id);
                        }}
                      >
                        {cartSuccessIds.includes(product.id) ? "Go to Cart" : "Add to Cart"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="featured-showcase-controls">
              <button type="button" className="featured-arrow-button" aria-label="Previous featured slide" onClick={() => setFeaturedIndex((current) => (current - 1 + featuredCarouselItems.length) % featuredCarouselItems.length)}><span aria-hidden="true">‹</span></button>
              <div className="featured-showcase-dots">
                {featuredCarouselItems.map((item, index) => (
                  <button key={item.id} type="button" aria-label={item.type === "product" ? "Show product " + item.product.name : "Show advertisement " + (index + 1)} aria-current={index === featuredIndex ? "true" : undefined} className={index === featuredIndex ? "is-active" : ""} onClick={() => setFeaturedIndex(index)} />
                ))}
              </div>
              <button type="button" className="featured-pause-button" aria-label={featuredPaused ? "Resume automatic slide rotation" : "Pause automatic slide rotation"} aria-pressed={featuredPaused} onClick={() => setFeaturedPaused((paused) => !paused)}><span aria-hidden="true">{featuredPaused ? "▶" : "Ⅱ"}</span></button>
              <button type="button" className="featured-arrow-button" aria-label="Next featured slide" onClick={() => setFeaturedIndex((current) => (current + 1) % featuredCarouselItems.length)}><span aria-hidden="true">›</span></button>
            </div>
          </div>
        </section>
      )}

      {/* Keep the animated flavour panels in sync with the same published Firestore catalogue used by the featured showcase and admin panel. */}


      <section className="brand-graphic-interlude" aria-labelledby="brand-graphic-title">
        <svg className="brand-graphic-wave" viewBox="0 0 1440 190" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 56 C115 18 170 104 292 82 C415 60 442 24 562 52 C682 80 718 112 842 77 C962 42 1001 18 1118 52 C1230 84 1305 105 1440 48 L1440 190 L0 190 Z" fill="#86191f" />
        </svg>
        <div className="brand-graphic-copy">
          <p className="brand-graphic-kicker"><span><img
            src="/images/mithila-flower.png"
            alt=""
            className="brand-story-flower"
            /></span> Rooted in Bihar · Made for every mood</p>
          <h2 id="brand-graphic-title">A little <em>desi.</em><br />A lot of <em>delight.</em></h2>
          <a href="#story" className="brand-graphic-link">The Story behind the crunch </a>
        </div>
        <div className="brand-graphic-art" aria-label="Original decorative makhana flower and pond illustration">
          <span className="brand-graphic-orbit orbit-a" />
          <span className="brand-graphic-orbit orbit-b" />
          <img className="makhana-art-svg" src="/images/pokhars-brand-illustration.svg" alt="POKHAR’S Mithila-inspired brand illustration" />
          <span className="brand-graphic-stamp"><b>100%</b><small>BIHAR<br/>HEART</small></span>
        </div>
      </section>

      <section className="hero hero-temporarily-hidden" id="top">
        <div className="hero-pink-shape" />
        <div className="hero-copy">
          <p className="hero-kicker"><span>✳</span> THE FLAVOUR PARTY STARTS HERE <span>✳</span></p>
          <h1>SNACK MOOD<br /><span>SWINGS</span></h1>
          <p className="hero-description">
            Crunchy little mood-lifters, inspired by Bihar and made for every kind of day.
            Pick your flavour. Follow your mood.
          </p>
          <a className="hero-button" href="#flavours">FIND YOUR FLAVOUR <span>↘</span></a>
          <div className="hero-sticker"><span>ROOTED IN</span><strong>BIHAR</strong><span>✳ SINCE ALWAYS ✳</span></div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-spark spark-one">✳</div>
          <div className="hero-spark spark-two">✺</div>
          <div className="hero-spark spark-three">✿</div>
          <div className="hero-pouch">
            <div className="pouch-crimp" />
            <div className="pouch-logo">POKHAR’S</div>
            <div className="pouch-rule" />
            <div className="pouch-flavour">MAKHANA<br />CRUNCH</div>
            <div className="pouch-orbit">✳</div>
            <div className="pouch-caption">A TASTE OF BIHAR</div>
            <div className="pouch-net">83 g</div>
          </div>
          <div className="hero-roundel"><span>GOOD</span><b>MOOD</b><span>FOOD!</span></div>
          <div className="hero-floating-note">little bites<br />BIG DELIGHT</div>
        </div>
      </section>


      <div className="ticker ticker-temporarily-hidden" aria-label="Brand message">
        <div className="ticker-track">
          {Array.from({ length: 2 }).map((_, index) => (
            <span className="ticker-set" key={index}>
              <span>CRUNCH INTO HAPPY</span><b>✳</b><span>ROOTED IN BIHAR</span><b>✳</b>
              <span>GOOD MOOD FOOD</span><b>✳</b><span>PASS THE MAKHANA</span><b>✳</b>
            </span>
          ))}
        </div>
      </div>

      <section className="flavours-section" id="flavours">
        <div className="section-heading">
          <div>
            <p className="section-kicker">The POKHAR’S flavour club</p>
            <h2>What’s your<br /><span>snack mood?</span></h2>
          </div>
          <p className="section-intro">
            From chill vibes to full-on fire, there’s a little crunch for every mood.
            Swipe through the flavour gang.
          </p>
        </div>

        {catalogueError && (
          <p className="catalogue-disclaimer" role="status">
            Firestore catalogue is temporarily unavailable. Showing preview products instead.
            Details: {catalogueError}
          </p>
        )}

        <div className="shop-toolbar">
          <div className="filter-list" aria-label="Filter products">
            {filters.map((item) => (
              <button
                className={filter === item ? "filter-button active" : "filter-button"}
                key={item}
                type="button"
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <span className="product-count">{visibleProducts.length} Flavour Picks</span>
        </div>

        <div className="product-grid">
          {visibleProducts.length === 0 ? (
            <div className="catalogue-empty">
              <strong>Fresh flavours are on the way.</strong>
              <span>We’re getting the approved POKHAR’S products ready for the shop. Please check back soon.</span>
            </div>
          ) : visibleProducts.map((product) => {
            return (
              <article className="product-card" key={product.id}>
                <Link className="product-card-open" href={"/products/" + encodeURIComponent(product.slug || product.id)} aria-label={"View details for " + product.name}>
                  <div className="card-heading" style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>
                    <p>{product.mood}</p>
                    <h3>{product.name}</h3>
                  </div>
                  <div className="product-visual" style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>
                    {(isDemoCatalogueMode || product.tag) && <span className="product-tag">{isDemoCatalogueMode ? "DEMO · NOT FOR SALE" : product.tag}</span>}
                    {product.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <>
                        <img
                          className="product-photo"
                          src={product.imageUrl}
                          alt={product.name + " pack"}
                          loading="lazy"
                          decoding="async"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                            event.currentTarget.parentElement?.classList.add("has-image-error");
                          }}
                        />
                        <div className="product-pack product-pack-fallback" aria-hidden="true">
                          <div className="pack-crimp" />
                          <div className="pack-brand">POKHAR’S</div>
                          <div className="pack-dots"><i /><i /><i /><i /></div>
                          <div className="pack-name">{product.name}</div>
                          <div className="pack-description">ROASTED MAKHANA</div>
                          <div className="pack-art">{product.symbol}</div>
                          <div className="pack-weight">{product.weight}</div>
                        </div>
                      </>
                    ) : (
                      <div className="product-pack">
                        <div className="pack-crimp" />
                        <div className="pack-brand">POKHAR’S</div>
                        <div className="pack-dots"><i /><i /><i /><i /></div>
                        <div className="pack-name">{product.name}</div>
                        <div className="pack-description">ROASTED MAKHANA</div>
                        <div className="pack-art">{product.symbol}</div>
                        <div className="pack-weight">{product.weight}</div>
                      </div>
                    )}
                  </div>
                  <div className="product-card-caption">
                    <span>{product.tagline}</span>
                    <b>View Details</b>
                  </div>
                </Link>
                <div className="product-info">
                  <div className="product-buy-row">
                    <div><strong>{formatPrice(product.price)}</strong>{product.mrp && product.mrp > product.price ? <del className="product-mrp">{formatPrice(product.mrp)}</del> : null}<span> / {product.weight}</span></div>
                    
<button
  className={`add-button cart-button ${
  animatingCartId === product.id ? "adding" : ""
} ${
  cartSuccessIds.includes(product.id) ? "success" : ""
}`}
  type="button"
  disabled={cartIsBusy}
  aria-label={"Add " + product.name + " to bag"}
  onClick={() => {
  if (cartSuccessIds.includes(product.id)) {
    setCartOpen(true);
    return;
  }

  handleAnimatedAddToCart(product.id);
}}
>
  <svg
    className="cart-icon"
    viewBox="0 0 24 24"
    width="22"
    height="22"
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
  <span className="cart-button-text">
  {cartSuccessIds.includes(product.id) ? "Go to Cart" : "Add to Cart"}
</span>
  <span className="progress-bar" aria-hidden="true" />
</button>

                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <p className="catalogue-disclaimer">
          Tap any flavour to explore its full details, ingredients, nutrition and other POKHAR’S picks.
        </p>

        <div className="all-flavours-card combo-builder" id="sunday-club">
          <div className="combo-heading">
            <h3>BUILD YOUR <span>COMBO</span></h3>
            <p>Pick your pack size and mix your favourite roasted makhana flavours.</p>
          </div>
          {catalogueProducts.length === 0 ? (
            <p className="combo-empty">Our flavour collection is being prepared. Check back soon.</p>
          ) : (
            <div className="combo-layout">
              <div className="combo-picker">
                <div className="combo-size-tabs" role="group" aria-label="Choose combo size">
                  {[2, 3, 5].map((size) => (
                    <button key={size} type="button" className={comboSize === size ? "active" : ""} aria-pressed={comboSize === size} onClick={() => { setComboSize(size); setComboSelection({}); }}>
                      {size} packs
                    </button>
                  ))}
                </div>
                <p className="combo-count">{Object.values(comboSelection).reduce((sum, count) => sum + count, 0)} of {comboSize} packs selected</p>
                <div className="combo-product-list">
                  {catalogueProducts.map((product) => {
                    const quantity = comboSelection[product.id] ?? 0;
                    const selectedCount = Object.values(comboSelection).reduce((sum, count) => sum + count, 0);
                    return (
                      <div className={"combo-product-row" + (quantity ? " is-selected" : "")} key={product.id}>
                        <div className="combo-product-thumb" style={{ "--flavour": product.accent } as React.CSSProperties}>
                          {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <span>{product.symbol}</span>}
                        </div>
                        <div className="combo-product-name">
                          <strong>{product.name}</strong>
                          <small>{product.weight} · {formatPrice(product.price)}</small>
                        </div>
                        <div className="combo-quantity">
                          <button type="button" aria-label={"Remove one " + product.name} disabled={quantity === 0} onClick={() => setComboSelection((current) => ({ ...current, [product.id]: Math.max(0, (current[product.id] ?? 0) - 1) }))}>−</button>
                          <span>{quantity}</span>
                          <button type="button" aria-label={"Add one " + product.name} disabled={selectedCount >= comboSize || quantity >= 20} onClick={() => setComboSelection((current) => ({ ...current, [product.id]: (current[product.id] ?? 0) + 1 }))}>+</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <aside className="combo-summary">
                <div className="combo-summary-packs">
                  {catalogueProducts.filter((product) => (comboSelection[product.id] ?? 0) > 0).slice(0, 3).map((product) => (
                    <div className="combo-summary-pack" key={product.id} style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>
                      {product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" /> : <span>{product.symbol}</span>}
                      <small>× {comboSelection[product.id]}</small>
                    </div>
                  ))}
                  {Object.values(comboSelection).reduce((sum, count) => sum + count, 0) === 0 && <span className="combo-summary-placeholder">Your flavour mix appears here</span>}
                </div>
                <h4>Your Combo ({Object.values(comboSelection).reduce((sum, count) => sum + count, 0)} Packs)</h4>
                <div className="combo-summary-lines">
                  {catalogueProducts.filter((product) => (comboSelection[product.id] ?? 0) > 0).map((product) => (
                    <div key={product.id}><span>{product.name} × {comboSelection[product.id]}</span><strong>{formatPrice(product.price * comboSelection[product.id])}</strong></div>
                  ))}
                </div>
                <div className="combo-total"><span>Combo total</span><strong>{formatPrice(catalogueProducts.reduce((sum, product) => sum + product.price * (comboSelection[product.id] ?? 0), 0))}</strong></div>
                <p className="combo-summary-note">Choose {comboSize} packs to complete your combo. Prices are based on individual pack rates.</p>
                <button
                  className="combo-add-button"
                  type="button"
                  disabled={cartIsBusy || Object.values(comboSelection).reduce((sum, count) => sum + count, 0) !== comboSize}
                  onClick={() => {
                    const next = { ...cartRef.current };
                    for (const [id, quantity] of Object.entries(comboSelection)) {
                      if (quantity > 0) next[id] = (next[id] ?? 0) + quantity;
                    }
                    if (Object.values(next).some((quantity) => quantity > 20)) {
                      setCartSyncError("A maximum of 20 packs per flavour can be added to the bag.");
                      setCartOpen(true);
                      return;
                    }
                    commitCartChange(next);
                    setCartOpen(true);
                  }}
                >ADD COMBO TO CART · {formatPrice(catalogueProducts.reduce((sum, product) => sum + product.price * (comboSelection[product.id] ?? 0), 0))}</button>
                <a href="#flavours" className="combo-details-link">Explore all flavours ↗</a>
              </aside>
            </div>
          )}
        </div>
      </section>

      <section className="brand-campaign-art-section" aria-label="POKHAR’S brand campaign artwork">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="brand-campaign-art-image"
          src="/images/pokhars-campaign-art%20%5BRecovered%5D.webp"
          alt="POKHAR’S Mithila-inspired campaign artwork"
          loading="lazy"
          decoding="async"
        />
      </section>

      <div className="mithila-border-divider" aria-hidden="true" />

      <section className="story-section" id="story">
        <div className="story-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="story-emblem-image"
            src="/images/pokhars-story-emblem.svg"
            alt="POKHAR’S Mithila-inspired emblem with traditional folk motifs"
            loading="lazy"
            decoding="async"
          />
          <span className="story-side-note" aria-hidden="true">A LITTLE ROOTS. A LOT OF HEART.</span>
        </div>
        <div className="story-copy">
          <p className="section-kicker">Our kind of crunch</p>
          <h2>From our<br />side of the map<br /><span>to your snack time.</span></h2>
          <p>
            POKHAR’S takes inspiration from Bihar’s makhana and Mithila’s colourful
            spirit. We’re bringing that familiar feeling into a fresh, fun snacking
            experience — one little crunch at a time.
          </p>
          <Link className="story-link" href="/our-story">Get to know POKHAR’S</Link>
        </div>
      </section>

      <div className="mithila-border-divider" aria-hidden="true" />

      <section className="heritage-section" id="heritage">
        <p className="section-kicker">A little culture in the crunch</p>
        <h2>Our Superheroes Behind <span>Our Superfood.</span></h2>
        <p className="heroes-section-intro">
          Every little crunch has a story — and it begins with the people of Bihar.
        </p>
        <div className="heroes-slider" aria-label="Meet the people behind POKHAR’S">
          <article key={heroIndex} className="heroes-intro-card" aria-live="polite">
            <div className="heroes-card-art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="heritage-emblem-image"
                src="/images/pokhars-story-emblem.svg"
                alt="Mithila-inspired portrait representing Bihar’s makhana-growing community"
                loading="lazy"
                decoding="async"
              />
              <span className="heroes-art-caption">Rooted in Bihar · Grown with care</span>
            </div>
            <div className="heroes-card-copy">
              <p className="heroes-card-kicker">{heroes[heroIndex].role}</p>
              <h3>{heroes[heroIndex].title}</h3>
              <p>{heroes[heroIndex].copy}</p>
              <div className="heroes-card-signoff"><span>✿</span> From the Heart of Bihar</div>
            </div>
          </article>
          <div className="heroes-slider-controls">
            <button type="button" className="heroes-slide-arrow" aria-label="Previous hero" onClick={() => setHeroIndex((heroIndex + heroes.length - 1) % heroes.length)}>←</button>
            <div className="heroes-slide-dots" aria-label={`Hero ${heroIndex + 1} of ${heroes.length}`}>
              {heroes.map((hero, index) => (
                <button key={hero.role} type="button" className={index === heroIndex ? "heroes-slide-dot active" : "heroes-slide-dot"} aria-label={`Show ${hero.role.toLowerCase()}`} aria-current={index === heroIndex ? "true" : undefined} onClick={() => setHeroIndex(index)} />
              ))}
            </div>
            <span className="heroes-slide-count">{String(heroIndex + 1).padStart(2,"0")} / {String(heroes.length).padStart(2,"0")}</span>
            <button type="button" className="heroes-slide-arrow" aria-label="Next hero" onClick={() => setHeroIndex((heroIndex + 1) % heroes.length)}>→</button>
          </div>
        </div>
      </section>

      <div className="mithila-border-divider" aria-hidden="true" />

      <section className="closing-banner">
        <p className="section-kicker">GOOD MOOD. GREAT CRUNCH.</p>
        <h2>Let’s make snack time<br /><span>a little happier.</span></h2>
        <a className="hero-button" href="#flavours">Pick your POKHAR&apos;S</a>
        <div className="closing-socials" aria-label="Follow POKHAR’S on social media">
          <a className="closing-social-icon" href="https://www.instagram.com/graphixabhii/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><img src="/images/social-icons/instagram.svg" alt="" /></a>
          <a className="closing-social-icon" href="https://x.com/graphicsbyabhi" target="_blank" rel="noopener noreferrer" aria-label="X" title="X"><img src="/images/social-icons/x.svg" alt="" /></a>
          <a className="closing-social-icon" href="https://www.youtube.com/results?search_query=POKHARS+makhana" target="_blank" rel="noopener noreferrer" aria-label="YouTube search for POKHARS" title="YouTube"><img src="/images/social-icons/youtube.svg" alt="" /></a>
          <a className="closing-social-icon" href="https://www.linkedin.com/in/abhijeet-kumar-38b90b336/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn"><img src="/images/social-icons/linkedin.svg" alt="" /></a>
          <a className="closing-social-icon" href="https://www.facebook.com/profile.php?id=61567775775075" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook"><img src="/images/social-icons/facebook.svg" alt="" /></a>
        </div>
        <span className="closing-spark spark-left">✿</span>
        <span className="closing-spark spark-right">✳</span>
      </section>

      <div className="mithila-border-divider" aria-hidden="true" />

      <footer className="site-footer" id="footer">
        <section className="footer-newsletter" aria-label="POKHAR’S newsletter">
          <div>
            <p className="footer-kicker">A little note from Bihar</p>
            <h2>Good things,<br /><span>straight to your inbox.</span></h2>
            <p>New flavours, fresh batches and little stories from our side of the map.</p>
          </div>
          <form className="footer-subscribe" action="mailto:officialpokhars@gmail.com" method="post" encType="text/plain">
            <label htmlFor="footer-email">Your email address</label>
            <div><input id="footer-email" type="email" name="email" placeholder="you@example.com" required /><button type="submit">SAY HELLO ↗</button></div>
            <small>We’ll only use your email to reply to your note.</small>
          </form>
        </section>
        <div className="footer-main">
          <div className="footer-brand-column">
            <a className="footer-logo-link" href="#top" aria-label="POKHAR’S home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="footer-logo-image" src="/images/Pokhar%E2%80%99s%20Logo%20with%20Swoosh.png" alt="POKHAR’S logo" />
            </a>
            <p>Rooted in Bihar. Made for your snack break.</p>
            <div className="footer-socials"><a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.youtube.com/" target="_blank" rel="noreferrer">YouTube</a></div>
          </div>
          <div className="footer-links">
            <div><strong>The good stuff</strong><a href="#flavours">Shop all flavours</a><Link href="/our-story">Our story</Link><a href="#heritage">Mithila roots</a><a href="#combo-builder">Build a combo</a></div>
            <div><strong>Need a hand?</strong><a href="/shipping-policy">Shipping & delivery</a><a href="mailto:officialpokhars@gmail.com">Contact us</a><a href="#top">Back to top ↑</a></div>
            <div><strong>Come say hello</strong><a href="mailto:officialpokhars@gmail.com">officialpokhars@gmail.com</a><span>Made with roots & heart<br />in Bihar, India</span></div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} POKHAR’S. All rights reserved.</span>
          <span>Good mood. Great crunch. · Bihar, India</span>
        </div>
      </footer>

      {cartOpen && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCartOpen(false);
        }}>
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="drawer-header">
              <div><p className="section-kicker">YOUR FLAVOUR PICKS</p><h2 id="cart-title">Your bag <em>({cartCount})</em></h2></div>
              <button className="close-drawer" type="button" aria-label="Close bag" onClick={() => setCartOpen(false)}>✕</button>
            </div>

            {cartItems.length === 0 ? (
              <div className="empty-cart">
                <span>✳</span><h3>Your bag is feeling empty.</h3>
                <p>Find your flavour and bring some crunch home.</p>
                <button className="drawer-cta" type="button" onClick={() => setCartOpen(false)}>BACK TO FLAVOURS</button>
              </div>
            ) : (
              <>
                <div className="cart-lines">
                  {cartItems.map((product) => (
                    <div className="cart-line" key={product.id}>
                      <div className="cart-thumb" style={{ "--flavour": product.accent, "--flavour-ink": product.ink } as React.CSSProperties}>P.</div>
                      <div className="cart-line-detail">
                        <strong>{product.name}</strong>
                        <span>{product.weight} · {formatPrice(product.price)}</span>
                        <div className="quantity-control">
                          <button type="button" disabled={cartIsBusy} aria-label={`Remove one ${product.name}`} onClick={() => changeQuantity(product.id, -1)}>−</button>
                          <span>{cart[product.id]}</span>
                          <button type="button" disabled={cartIsBusy || (cart[product.id] ?? 0) >= 20} aria-label={`Add one ${product.name}`} onClick={() => changeQuantity(product.id, 1)}>+</button>
                        </div>
                      </div>
                      <strong className="line-total">{formatPrice(product.price * cart[product.id])}</strong>
                    </div>
                  ))}
                </div>
                <div className="drawer-summary">
                  <p className="cart-sync-note">
                    {cartSyncError
                      ? `Cart sync issue: ${cartSyncError}`
                      : user
                        ? (cloudCartReady ? "✓ Cart synced to your account" : "Syncing your cart…")
                        : "Cart saved on this device"}
                  </p>
                  <section className="price-breakdown" aria-label="Price breakup">
                    <div className="price-breakdown-row">
                      <span>Items subtotal ({cartCount} {cartCount === 1 ? "pack" : "packs"})</span>
                      <strong>{formatPricePaise(Math.round(subtotal * 100))}</strong>
                    </div>
                    <div className="price-breakdown-row">
                      <span>Discount / coupon {appliedCoupon ? "(" + appliedCoupon.code + ")" : ""}</span>
                      <strong>{couponDiscountPaise ? "−" + formatPricePaise(couponDiscountPaise) : formatPricePaise(0)}</strong>
                    </div>
                    <div className="price-breakdown-row">
                      <span>Delivery</span>
                      <strong>{isDemoCatalogueMode ? formatPricePaise(0) : "Calculated at checkout"}</strong>
                    </div>
                    <div className="price-breakdown-row">
                      <span>GST / taxes</span>
                      <strong>{isDemoCatalogueMode ? "Not charged" : "Not included"}</strong>
                    </div>
                    <div className="price-breakdown-row price-breakdown-total">
                      <span>{isDemoCatalogueMode ? "Total for test payment" : "Items total before delivery"}</span>
                      <strong>{formatPricePaise(cartTotalPaise)}</strong>
                    </div>
                  </section>
                  <div className="coupon-apply-row">
                    <label htmlFor="checkout-coupon-code">COUPON CODE<input id="checkout-coupon-code" maxLength={32} value={couponInput} onChange={(event) => { setCouponInput(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "")); setCouponError(null); }} placeholder="ENTER CODE" /></label>
                    <button type="button" disabled={couponBusy || !couponInput.trim() || !user} onClick={() => void applyCoupon()}>{couponBusy ? "CHECKING…" : appliedCoupon ? "RECHECK" : "APPLY"}</button>
                    {appliedCoupon && <button type="button" className="coupon-remove" onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponError(null); }}>REMOVE</button>}
                  </div>
                  {couponError && <p className="checkout-feedback error" role="alert">{couponError}</p>}
                  {appliedCoupon && <p className="checkout-feedback">Coupon {appliedCoupon.code} applied. You save {formatPricePaise(appliedCoupon.discountPaise)}.</p>}
                  <p className="price-breakdown-footnote">
                    {isDemoCatalogueMode
                      ? "Demo sample prices only. Coupon discounts are simulated; delivery and GST are not collected. This test order will not be shipped and will not change stock."
                      : "This checkout is test-only. Delivery is recalculated for the saved PIN code at checkout; GST/tax is not calculated in this test build. No real payment is collected."}
                  </p>
                  {isDemoCatalogueMode ? (
                    <div className="checkout-notice demo-checkout-notice">
                      <strong>DEMO TEST CHECKOUT · NO DELIVERY</strong>
                      <span>Use Razorpay Test Mode to simulate payment for sample products. No real money is taken, no parcel is shipped and sample stock is never changed.</span>
                    </div>
                  ) : (
                    <ShippingChecker subtotalPaise={Math.round(subtotal * 100)} weightGrams={cartWeightGrams} />
                  )}
                  {!user ? (
                    <div className="checkout-notice">Sign in to choose a saved address/contact before test checkout. No real payment will be taken.</div>
                  ) : savedAddresses.length === 0 ? (
                    <div className="checkout-notice">Add a saved address/contact to your account before test checkout. Demo test orders are not delivered.</div>
                  ) : (
                    <label className="checkout-address-label" htmlFor="checkout-address">{isDemoCatalogueMode ? "TEST CONTACT" : "DELIVER TO"}
                      <select id="checkout-address" value={selectedAddressId} onChange={(event) => setSelectedAddressId(event.target.value)}>
                        {savedAddresses.map((address) => <option key={address.id} value={address.id}>{address.recipientName} · {address.city} · {address.pincode}{address.isDefault ? " · Default" : ""}</option>)}
                      </select>
                    </label>
                  )}
                  {checkoutError && <p className="checkout-feedback error" role="alert">{checkoutError}</p>}
                  {checkoutMessage && <p className="checkout-feedback" role="status">{checkoutMessage}</p>}
                  {pendingPayment && <button className="drawer-cta checkout-button secondary" type="button" disabled={checkoutBusy} onClick={() => void checkPaymentAgain()}>{checkoutBusy ? "CHECKING…" : "CHECK PAYMENT STATUS"}</button>}
                  {user && savedAddresses.length > 0 && !checkoutConfig?.enabled && <div className="checkout-notice">Test checkout is not configured yet. Live payments are disabled.</div>}
                  {user && savedAddresses.length === 0 && <a className="checkout-address-link" href="/account/addresses">ADD A DELIVERY ADDRESS →</a>}
                  <button
                    className="drawer-cta checkout-button"
                    type="button"
                    disabled={checkoutBusy || cartIsBusy || (Boolean(user) && (!checkoutConfig?.enabled || !selectedAddressId || savedAddresses.length === 0 || !hasLiveCatalogue))}
                    onClick={() => void startCheckout()}
                  >
                    {checkoutBusy ? "PREPARING TEST CHECKOUT…" : !user ? "SIGN IN TO CHECK OUT" : checkoutConfig?.enabled ? "CONTINUE TO TEST PAYMENT" : "TEST CHECKOUT NOT CONFIGURED"}
                  </button>
                  <p className="checkout-method-note">UPI · CARDS · NETBANKING · WALLETS · PAYMENT OPTIONS SHOWN BY RAZORPAY</p>
                  <p className="checkout-live-note">{isDemoCatalogueMode ? "DEMO TEST ONLY · NO REAL MONEY · NO DELIVERY OR STOCK CHANGES" : "TEST MODE ONLY · NO REAL PAYMENT · LIVE PAYMENTS DISABLED"}</p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
