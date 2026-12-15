"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  MapPin,
  CreditCard,
  CheckCircle2,
  ShieldCheck,
  Truck,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Package,
  Tag,
} from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { formatPaise } from "@/lib/pricing/money";
import { useToast } from "@/components/ui/toast";

export function CheckoutClient({ isBuyNowMode = false }: { isBuyNowMode?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const { items: cartItems, buyNowItem, clearCart, clearBuyNow } = useCart();
  const isDirectBuyNow = isBuyNowMode && buyNowItem !== null;
  const items = React.useMemo(
    () => (isDirectBuyNow && buyNowItem ? [buyNowItem] : cartItems),
    [isDirectBuyNow, buyNowItem, cartItems],
  );
  const totalQuantity = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotalPaise = items.reduce((acc, i) => acc + i.pricePaise * i.quantity, 0);
  const totalMrpPaise = items.reduce((acc, i) => acc + i.mrpPaise * i.quantity, 0);
  const savingsPaise = Math.max(0, totalMrpPaise - subtotalPaise);
  const finishCheckoutCart = () => {
    if (isDirectBuyNow) {
      clearBuyNow();
    } else {
      clearCart();
    }
  };

  const [mounted, setMounted] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [placedOrder, setPlacedOrder] = React.useState<{
    orderId: string;
    orderNumber: string;
    totalPaise: number;
  } | null>(null);

  // Address state
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [street, setStreet] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("Tamil Nadu");
  const [pincode, setPincode] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<"RAZORPAY" | "UPI" | "CARD">("RAZORPAY");
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  // Coupon state
  const [couponCodeInput, setCouponCodeInput] = React.useState("");
  const [appliedCoupon, setAppliedCoupon] = React.useState<{
    code: string;
    discountPaise: number;
    description: string;
  } | null>(null);
  const [couponLoading, setCouponLoading] = React.useState(false);
  const [couponError, setCouponError] = React.useState<string | null>(null);
  const [serverPricing, setServerPricing] = React.useState<{
    subtotalPaise: number;
    productSavingsPaise: number;
    comboSavingsPaise: number;
    couponDiscountPaise: number;
    shippingPaise: number;
    isShippingFree: boolean;
    lines: Array<{
      item?: { id?: string; variantId?: string };
      lineFinalPaise: number;
    }>;
  } | null>(null);

  const generateIdempotencyKey = React.useCallback(() => {
    return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }, []);

  const submitLockRef = React.useRef(false);
  const idempotencyKeyRef = React.useRef<string>("");
  const cartSignature = React.useMemo(
    () =>
      JSON.stringify({
        items: items.map((i) => ({ id: i.id, q: i.quantity })),
        coupon: appliedCoupon?.code ?? null,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        street: street.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        paymentMethod,
      }),
    [items, appliedCoupon?.code, name, phone, email, street, city, state, pincode, paymentMethod],
  );

  React.useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  }, [cartSignature, generateIdempotencyKey]);

  React.useEffect(() => {
    if (items.length === 0) {
      setServerPricing(null);
      return;
    }
    let cancelled = false;
    fetch("/api/pricing/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({
          id: i.id,
          productId: i.productId,
          variantId: i.id,
          quantity: i.quantity,
        })),
        couponCode: appliedCoupon?.code ?? null,
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json.ok && json.data?.pricing) {
          setServerPricing(json.data.pricing);
          if (appliedCoupon?.code && json.data.couponError) {
            setCouponError(json.data.couponError);
            setAppliedCoupon(null);
          }
        } else {
          setServerPricing(null);
        }
      })
      .catch(() => {
        if (!cancelled) setServerPricing(null);
      });
    return () => {
      cancelled = true;
    };
  }, [items, appliedCoupon?.code]);

  React.useEffect(() => {
    setMounted(true);
    // Try prefilling from logged in session
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.data?.user) {
          const u = data.data.user;
          if (u.name) setName(u.name);
          if (u.phone) setPhone(u.phone.replace("+91", ""));
          if (u.email) setEmail(u.email);
        }
      })
      .catch(() => {});
  }, []);

  if (!mounted) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <RefreshCw className="size-6 animate-spin text-gold" />
      </div>
    );
  }

  // If order is placed, show confirmation screen
  if (placedOrder) {
    return (
      <div className="mx-auto max-w-xl py-12 px-4 text-center">
        <div className="rounded-xl border border-line bg-surface p-8 shadow-sm space-y-5">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-green-100 text-green-700">
            <CheckCircle2 className="size-10" />
          </div>

          <div>
            <span className="rounded bg-gold/15 px-3 py-1 text-xs font-bold text-gold-dark tracking-wide uppercase">
              Order Confirmed
            </span>
            <h1 className="mt-3 text-2xl font-black text-ink">Thank You for Your Order!</h1>
            <p className="mt-1 text-sm text-muted">
              Your GM Garments surplus shipment is being prepared in Tirupur.
            </p>
          </div>

          <div className="rounded border border-line bg-page p-4 text-left space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted">Order Number</span>
              <span className="font-mono font-bold text-ink">{placedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted">Total Amount</span>
              <span className="font-bold text-ink">{formatPaise(placedOrder.totalPaise)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted">Payment Status</span>
              <span className="font-bold text-success">Authorized & Verified</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted">Estimated Delivery</span>
              <span className="font-semibold text-ink">3-5 Business Days (Express)</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:justify-center">
            <Link
              href={`/account/orders/${placedOrder.orderId}`}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors"
            >
              Track &amp; View Order
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-surface px-6 text-xs font-bold text-ink hover:bg-page transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // If cart is empty
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 px-4 text-center">
        <div className="rounded-xl border border-line bg-surface p-8 shadow-sm space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-cream text-gold-dark">
            <ShoppingBag className="size-7" />
          </div>
          <h1 className="text-lg font-bold text-ink">Your Shopping Bag is Empty</h1>
          <p className="text-xs text-muted">
            Explore authentic surplus clothing, activewear, yoga mats, and accessories at direct export prices.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-6 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors"
          >
            Start Shopping
          </Link>
        </div>
      </div>
    );
  }

  const FREE_SHIPPING_THRESHOLD = 99900;
  const effectiveSubtotalPaise = serverPricing ? serverPricing.subtotalPaise : subtotalPaise;
  const isFreeShipping = serverPricing
    ? serverPricing.isShippingFree
    : effectiveSubtotalPaise >= FREE_SHIPPING_THRESHOLD;
  const shippingPaise = serverPricing ? serverPricing.shippingPaise : isFreeShipping ? 0 : 4900;
  const couponDiscountPaise = serverPricing
    ? serverPricing.couponDiscountPaise
    : appliedCoupon
      ? appliedCoupon.discountPaise
      : 0;
  const offerAndComboSavingsPaise = serverPricing
    ? serverPricing.productSavingsPaise + serverPricing.comboSavingsPaise
    : 0;
  const taxableSubtotalPaise = Math.max(0, effectiveSubtotalPaise - couponDiscountPaise);
  const baseLineSubtotal = serverPricing
    ? serverPricing.lines.reduce((acc, l) => acc + l.lineFinalPaise, 0)
    : subtotalPaise;
  const discountRatio = baseLineSubtotal > 0 ? taxableSubtotalPaise / baseLineSubtotal : 1;
  const gstPaise = items.reduce((acc, item) => {
    const rate = item.gstRate ?? 5;
    const matchedLine = serverPricing?.lines.find(
      (l) => l.item?.variantId === item.id || l.item?.id === item.id,
    );
    const lineBase = matchedLine?.lineFinalPaise ?? item.pricePaise * item.quantity;
    return acc + Math.round(lineBase * discountRatio * (rate / 100));
  }, 0);
  const totalAmountPaise = taxableSubtotalPaise + gstPaise + shippingPaise;

  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim()) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCodeInput.trim(),
          subtotalPaise,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || data.error || "Failed to validate coupon");
      }
      setAppliedCoupon(data.data);
      toast({
        title: `Coupon ${data.data.code} applied!`,
        description: `Saved ${formatPaise(data.data.discountPaise)}`,
      });
    } catch (err: any) {
      setCouponError(err.message || "Invalid coupon code");
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    const newErrors: Record<string, string> = {};

    const cleanPhoneDigits = phone.replace(/\D/g, "").replace(/^91(?=[6-9]\d{9}$)/, "");
    if (!name.trim() || name.length < 2) newErrors.name = "Enter your full name.";
    if (!/^[6-9]\d{9}$/.test(cleanPhoneDigits)) {
      newErrors.phone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Enter a valid email address for your order & invoice.";
    }
    if (!street.trim() || street.length < 5) newErrors.street = "Enter complete street address.";
    if (!city.trim()) newErrors.city = "Enter city.";
    if (!state.trim()) newErrors.state = "Enter state.";
    if (!/^[1-8]\d{5}$/.test(pincode.trim())) newErrors.pincode = "Enter a valid 6-digit Indian PIN code.";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast({ title: "Please fill in all delivery details.", variant: "error" });
      return;
    }

    setErrors({});
    submitLockRef.current = true;
    setSubmitting(true);
    let razorpayModalOpened = false;

    try {
      // 1. Create order in PostgreSQL database
      const payload = {
        items: items.map((i) => ({
          id: i.id,
          productId: i.productId,
          name: i.name,
          brandName: i.brandName,
          sku: i.sku,
          size: i.size,
          colorName: i.colorName,
          pricePaise: i.pricePaise,
          mrpPaise: i.mrpPaise,
          imageUrl: i.imageUrl,
          quantity: i.quantity,
        })),
        shippingAddress: {
          name: name.trim(),
          phone: `+91${phone.replace(/\D/g, "").slice(-10)}`,
          street: street.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: pincode.trim(),
        },
        email: email.trim().toLowerCase(),
        paymentMethod,
        couponCode: appliedCoupon?.code,
        idempotencyKey: idempotencyKeyRef.current || undefined,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (res.status === 409 || json.error?.code === "ORDER_RETRY_REQUIRED" || res.status >= 400) {
          idempotencyKeyRef.current = generateIdempotencyKey();
        }
        throw new Error(json.error?.message || json.error || "Failed to create order");
      }

      const createdOrderId = json.data.orderId;
      const createdOrderNumber = json.data.orderNumber;
      const orderAccessToken = json.data.orderAccessToken as string | undefined;
      const totalPaise = json.data.totalPaise;

      // 2. Initiate Razorpay Checkout
      const rzpRes = await fetch("/api/checkout/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: createdOrderId, orderAccessToken }),
      });

      const rzpJson = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpJson.ok) {
        if (rzpRes.status === 409 || rzpRes.status === 400) {
          idempotencyKeyRef.current = generateIdempotencyKey();
        }
        throw new Error(rzpJson.error?.message || "Failed to initialize Razorpay checkout");
      }

      const rzpData = rzpJson.data;

      // If Razorpay JS SDK is loaded, not paused/simulated, and non-mock key is set
      const sdkReady = typeof window !== "undefined" && Boolean((window as any).Razorpay);
      if (!rzpData.paused && !rzpData.simulated && !sdkReady) {
        throw new Error("Razorpay payment gateway is still loading. Please try again in a moment.");
      }

      const isRealRazorpay =
        !rzpData.paused &&
        !rzpData.simulated &&
        sdkReady &&
        rzpData.keyId &&
        !rzpData.keyId.includes("Demo");

      if (isRealRazorpay) {
        const rzp = new (window as any).Razorpay({
          key: rzpData.keyId,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: "GM Garments",
          description: `Surplus Garments Order ${createdOrderNumber}`,
          image: "/brand/gm-logo-dark-bg.svg",
          order_id: rzpData.razorpayOrderId,
          prefill: {
            name: rzpData.customerName,
            email: rzpData.customerEmail,
            contact: rzpData.customerPhone,
          },
          method: {
            upi: true,
            card: true,
            netbanking: false,
            wallet: false,
            emi: false,
            paylater: false,
          },
          config: {
            display: {
              blocks: {
                upi_first: {
                  name: "UPI / GPay / PhonePe / Paytm",
                  instruments: [{ method: "upi" }],
                },
                cards: {
                  name: "Credit / Debit Cards",
                  instruments: [{ method: "card" }],
                },
              },
              sequence: ["block.upi_first", "block.cards"],
              preferences: {
                show_default_blocks: false,
              },
            },
          },
          theme: { color: "#A8D92F" },
          modal: {
            ondismiss: function () {
              submitLockRef.current = false;
              setSubmitting(false);
            },
          },
          handler: async function (response: any) {
            try {
              const verifyRes = await fetch("/api/checkout/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  orderId: createdOrderId,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                  orderAccessToken,
                }),
              });
              const verifyJson = await verifyRes.json().catch(() => ({}));
              if (!verifyRes.ok || !verifyJson.ok) {
                const msg =
                  verifyJson.error?.message ||
                  "Payment could not be verified. Please contact support with your payment ID.";
                setErrors((prev) => ({ ...prev, form: msg }));
                toast({ title: "Payment verification failed", description: msg, variant: "error" });
                submitLockRef.current = false;
                setSubmitting(false);
                return;
              }
              finishCheckoutCart();
              setPlacedOrder({
                orderId: createdOrderId,
                orderNumber: createdOrderNumber,
                totalPaise,
              });
              submitLockRef.current = false;
              setSubmitting(false);
              toast({ title: "Payment verified successfully!", variant: "success" });
            } catch (verifyErr) {
              const msg =
                verifyErr instanceof Error ? verifyErr.message : "Payment verification error.";
              setErrors((prev) => ({ ...prev, form: msg }));
              toast({ title: "Payment verification failed", description: msg, variant: "error" });
              submitLockRef.current = false;
              setSubmitting(false);
            }
          },
        });
        razorpayModalOpened = true;
        rzp.open();
      } else {
        // Direct sandbox/test mode verification simulation
        const verifyRes = await fetch("/api/checkout/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: createdOrderId,
            razorpayOrderId: rzpData.razorpayOrderId,
            razorpayPaymentId: `pay_sim_${Date.now()}`,
            razorpaySignature: "simulated_success_sig",
            orderAccessToken,
          }),
        });

        const verifyJson = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyJson.ok) {
          throw new Error(verifyJson.error?.message || "Payment verification failed");
        }

        finishCheckoutCart();
        setPlacedOrder({
          orderId: createdOrderId,
          orderNumber: createdOrderNumber,
          totalPaise,
        });
        toast({ title: "Order placed & payment verified!", variant: "success" });
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to place order", variant: "error" });
    } finally {
      if (!razorpayModalOpened) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="mx-auto max-w-6xl py-8 px-4">
      <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Checkout &amp; Order Placement</h1>
          <p className="text-xs text-muted">Complete delivery address and online payment to confirm your order.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted">
          <span className="text-gold-dark font-bold">1. Delivery</span>
          <span>→</span>
          <span className="text-gold-dark font-bold">2. Payment</span>
          <span>→</span>
          <span>3. Confirm</span>
        </div>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Delivery Address & Payment Options (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Step 1: Delivery Address */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center gap-2">
              <MapPin className="size-4 text-gold-dark" />
              <span>1. Delivery Address</span>
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Full Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Adhurva Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    errors.name ? "border-danger" : "border-line"
                  }`}
                />
                {errors.name && <p className="text-[11px] text-danger mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Phone Number <span className="text-danger">*</span>
                </label>
                <div className="flex">
                  <span className="inline-flex min-h-9 items-center rounded-l border border-r-0 border-line bg-page px-2.5 text-xs text-muted">
                    +91
                  </span>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`min-h-9 w-full rounded-r border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                      errors.phone ? "border-danger" : "border-line"
                    }`}
                  />
                </div>
                {errors.phone && <p className="text-[11px] text-danger mt-1">{errors.phone}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Email Address (for order updates &amp; invoice) <span className="text-danger">*</span>
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                  errors.email ? "border-danger" : "border-line"
                }`}
              />
              {errors.email && <p className="text-[11px] text-danger mt-1">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Street Address / House No. / Landmark <span className="text-danger">*</span>
              </label>
              <textarea
                rows={2}
                placeholder="Flat / Building Name, Street, Area, Landmark..."
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className={`w-full rounded border bg-page p-2.5 text-xs text-ink focus:border-gold focus:outline-none ${
                  errors.street ? "border-danger" : "border-line"
                }`}
              />
              {errors.street && <p className="text-[11px] text-danger mt-1">{errors.street}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  City <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Tirupur / Chennai"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    errors.city ? "border-danger" : "border-line"
                  }`}
                />
                {errors.city && <p className="text-[11px] text-danger mt-1">{errors.city}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  State <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    errors.state ? "border-danger" : "border-line"
                  }`}
                />
                {errors.state && <p className="text-[11px] text-danger mt-1">{errors.state}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  PIN Code <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="641601"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.slice(0, 6))}
                  className={`min-h-9 w-full rounded border bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none ${
                    errors.pincode ? "border-danger" : "border-line"
                  }`}
                />
                {errors.pincode && <p className="text-[11px] text-danger mt-1">{errors.pincode}</p>}
              </div>
            </div>
          </div>

          {/* Step 2: Payment Method */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center gap-2">
              <CreditCard className="size-4 text-gold-dark" />
              <span>2. Payment Method (Online Payments Only)</span>
            </h2>

            <div className="space-y-2.5">
              <label
                className={`flex items-center justify-between rounded border p-3.5 cursor-pointer transition-colors ${
                  paymentMethod === "RAZORPAY"
                    ? "border-gold bg-cream/40"
                    : "border-line bg-page hover:bg-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "RAZORPAY"}
                    onChange={() => setPaymentMethod("RAZORPAY")}
                    className="size-4 accent-gold"
                  />
                  <div>
                    <span className="text-xs font-bold text-ink">Razorpay Secure Checkout (UPI First)</span>
                    <p className="text-[11px] text-muted">GPay, PhonePe, Paytm, UPI QR &amp; Cards (Visa / Mastercard / RuPay)</p>
                  </div>
                </div>
                <span className="rounded bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-dark">
                  INSTANT
                </span>
              </label>

              <label
                className={`flex items-center justify-between rounded border p-3.5 cursor-pointer transition-colors ${
                  paymentMethod === "UPI"
                    ? "border-gold bg-cream/40"
                    : "border-line bg-page hover:bg-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "UPI"}
                    onChange={() => setPaymentMethod("UPI")}
                    className="size-4 accent-gold"
                  />
                  <div>
                    <span className="text-xs font-bold text-ink">Direct UPI (GPay, PhonePe, Paytm)</span>
                    <p className="text-[11px] text-muted">Zero fee UPI QR and VPA collect</p>
                  </div>
                </div>
              </label>
            </div>

            <div className="flex items-center gap-2 rounded bg-green-50 border border-green-200 p-2.5 text-xs text-green-800">
              <ShieldCheck className="size-4 shrink-0 text-green-600" />
              <span>Razorpay 256-bit encrypted checkout. Applicable GST is added extra at checkout.</span>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Action (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          {/* Order Summary Card */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center justify-between">
              <span>{isDirectBuyNow ? "Direct Buy Now Summary" : "Order Summary"}</span>
              <span className="text-xs text-muted">{totalQuantity} {totalQuantity === 1 ? "Item" : "Items"}</span>
            </h2>
            {isDirectBuyNow && (
              <p className="rounded bg-cream/80 border border-gold/30 px-2.5 py-1.5 text-[11px] font-medium text-ink">
                Buying this item directly — your saved shopping bag items are kept separate.
              </p>
            )}

            {/* Items Mini List */}
            <div className="max-h-60 overflow-y-auto divide-y divide-line pr-1">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-2.5 text-xs">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded border border-line bg-page">
                    <Image src={item.imageUrl} alt={item.name} fill className="object-contain p-1" sizes="48px" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink line-clamp-1">{item.name}</p>
                    <p className="text-[11px] text-muted">
                      {[item.colorName, item.size].filter(Boolean).join(" · ")} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-ink">{formatPaise(item.pricePaise * item.quantity)}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon Code Section */}
            <div className="rounded border border-line/70 bg-page p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Tag className="size-3.5 text-gold-dark" />
                  Have a Coupon?
                </span>
                {appliedCoupon && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponError(null);
                      toast({ title: "Coupon removed" });
                    }}
                    className="text-[11px] text-danger hover:underline font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>

              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded bg-green-50 border border-green-200 px-2.5 py-1.5 text-xs text-green-800">
                  <span className="font-bold">✓ {appliedCoupon.code} applied ({appliedCoupon.description})</span>
                  <span className="font-semibold text-green-700">-{formatPaise(appliedCoupon.discountPaise)}</span>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter coupon (e.g. GM10)"
                    value={couponCodeInput}
                    onChange={(e) => {
                      setCouponCodeInput(e.target.value.toUpperCase());
                      setCouponError(null);
                    }}
                    className="min-h-9 flex-1 rounded border border-line bg-surface px-3 text-xs uppercase tracking-wider text-ink focus:border-gold focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={couponLoading || !couponCodeInput.trim()}
                    onClick={handleApplyCoupon}
                    className="rounded bg-gold px-3 text-xs font-bold text-black hover:bg-gold-light disabled:opacity-50"
                  >
                    {couponLoading ? "..." : "APPLY"}
                  </button>
                </div>
              )}
              {couponError && <p className="text-[11px] text-danger">{couponError}</p>}
            </div>

            {/* Price Calculations */}
            <div className="space-y-2 border-t border-line pt-3 text-xs">
              <div className="flex justify-between text-muted">
                <span>Items Subtotal (Excl. GST)</span>
                <span>{formatPaise(effectiveSubtotalPaise)}</span>
              </div>
              {savingsPaise + offerAndComboSavingsPaise > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Discount &amp; Offer Savings</span>
                  <span>- {formatPaise(savingsPaise + offerAndComboSavingsPaise)}</span>
                </div>
              )}
              {couponDiscountPaise > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span>- {formatPaise(couponDiscountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>GST (Added Extra)</span>
                <span className="text-ink font-medium">+ {formatPaise(gstPaise)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Express Delivery</span>
                <span className={isFreeShipping ? "text-green-700 font-bold" : "text-ink"}>
                  {isFreeShipping ? "FREE" : "₹49"}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-sm font-black text-ink">
                <span>Total Payable (Incl. GST)</span>
                <span>{formatPaise(totalAmountPaise)}</span>
              </div>
            </div>

            {/* Submit Place Order Button */}
            {errors.form && (
              <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
                {errors.form}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 flex items-center justify-center gap-2 rounded bg-primary px-5 text-sm font-black text-charcoal hover:bg-primary-dark transition-colors shadow-sm disabled:opacity-50"
            >
              {submitting ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <ShieldCheck className="size-4.5" />
              )}
              <span>{submitting ? "Placing Order..." : `PLACE ORDER & PAY (${formatPaise(totalAmountPaise)})`}</span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-muted">
              <Truck className="size-3.5 text-gold-dark" />
              <span>Ships directly from GM Garments Tirupur warehouse</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

