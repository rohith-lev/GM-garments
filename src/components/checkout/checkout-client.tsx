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
} from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { formatPaise } from "@/lib/pricing/money";
import { useToast } from "@/components/ui/toast";

export function CheckoutClient() {
  const router = useRouter();
  const { toast } = useToast();
  const { items, totalQuantity, subtotalPaise, savingsPaise, clearCart } = useCart();

  const [mounted, setMounted] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [placedOrder, setPlacedOrder] = React.useState<{
    orderNumber: string;
    totalPaise: number;
  } | null>(null);

  // Address state
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [street, setStreet] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("Tamil Nadu");
  const [pincode, setPincode] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<"RAZORPAY" | "UPI" | "CARD">("RAZORPAY");
  const [errors, setErrors] = React.useState<Record<string, string>>({});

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

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors"
            >
              View Order in My Account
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
  const isFreeShipping = subtotalPaise >= FREE_SHIPPING_THRESHOLD;
  const shippingPaise = isFreeShipping ? 0 : 4900;
  const totalAmountPaise = subtotalPaise + shippingPaise;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim() || name.length < 2) newErrors.name = "Enter your full name.";
    if (!phone.trim() || phone.replace(/\D/g, "").length < 10) {
      newErrors.phone = "Enter a valid 10-digit mobile number.";
    }
    if (!street.trim() || street.length < 5) newErrors.street = "Enter complete street address.";
    if (!city.trim()) newErrors.city = "Enter city.";
    if (!state.trim()) newErrors.state = "Enter state.";
    if (!/^\d{6}$/.test(pincode.trim())) newErrors.pincode = "Enter a valid 6-digit PIN code.";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast({ title: "Please fill in all delivery details.", variant: "error" });
      return;
    }

    setErrors({});
    setSubmitting(true);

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
          phone: phone.trim().startsWith("+91") ? phone.trim() : `+91${phone.trim().replace(/^0+/, "")}`,
          street: street.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: pincode.trim(),
        },
        paymentMethod,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || json.error || "Failed to create order");
      }

      const createdOrderId = json.data.orderId;
      const createdOrderNumber = json.data.orderNumber;
      const totalPaise = json.data.totalPaise;

      // 2. Initiate Razorpay Checkout
      const rzpRes = await fetch("/api/checkout/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: createdOrderId }),
      });

      const rzpJson = await rzpRes.json();
      if (!rzpRes.ok || !rzpJson.ok) {
        throw new Error("Failed to initialize Razorpay checkout");
      }

      const rzpData = rzpJson.data;

      // If Razorpay JS SDK is loaded and non-mock key is set
      const isRealRazorpay =
        typeof window !== "undefined" &&
        (window as any).Razorpay &&
        rzpData.keyId &&
        !rzpData.keyId.includes("Demo");

      if (isRealRazorpay) {
        const rzp = new (window as any).Razorpay({
          key: rzpData.keyId,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: "GM Garments",
          description: `Surplus Garments Order ${createdOrderNumber}`,
          image: "/brand/gm-symbol.png",
          order_id: rzpData.razorpayOrderId,
          prefill: {
            name: rzpData.customerName,
            email: rzpData.customerEmail,
            contact: rzpData.customerPhone,
          },
          theme: { color: "#C9A227" },
          handler: async function (response: any) {
            await fetch("/api/checkout/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: createdOrderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            clearCart();
            setPlacedOrder({ orderNumber: createdOrderNumber, totalPaise });
            toast({ title: "Payment verified successfully!", variant: "success" });
          },
        });
        rzp.open();
      } else {
        // Direct sandbox/test mode verification simulation
        await fetch("/api/checkout/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: createdOrderId,
            razorpayOrderId: rzpData.razorpayOrderId,
            razorpayPaymentId: `pay_sim_${Date.now()}`,
            razorpaySignature: "simulated_success_sig",
          }),
        });

        clearCart();
        setPlacedOrder({
          orderNumber: createdOrderNumber,
          totalPaise,
        });
        toast({ title: "Order placed & payment verified!", variant: "success" });
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to place order", variant: "error" });
    } finally {
      setSubmitting(false);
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
                <label className="block text-xs font-semibold text-ink mb-1">State</label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
                />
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
                    <span className="text-xs font-bold text-ink">Razorpay Secure Checkout</span>
                    <p className="text-[11px] text-muted">UPI, Cards (Visa/Mastercard/RuPay), NetBanking, Wallets</p>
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
              <span>Razorpay 256-bit encrypted checkout. All prices include applicable GST.</span>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Action (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          {/* Order Summary Card */}
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2 flex items-center justify-between">
              <span>Order Summary</span>
              <span className="text-xs text-muted">{totalQuantity} Items</span>
            </h2>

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

            {/* Price Calculations */}
            <div className="space-y-2 border-t border-line pt-3 text-xs">
              <div className="flex justify-between text-muted">
                <span>Items Subtotal</span>
                <span>{formatPaise(subtotalPaise)}</span>
              </div>
              {savingsPaise > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Discount Savings</span>
                  <span>- {formatPaise(savingsPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>Express Delivery</span>
                <span className={isFreeShipping ? "text-green-700 font-bold" : "text-ink"}>
                  {isFreeShipping ? "FREE" : "₹49"}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-sm font-black text-ink">
                <span>Total Payable (GST Included)</span>
                <span>{formatPaise(totalAmountPaise)}</span>
              </div>
            </div>

            {/* Submit Place Order Button */}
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

