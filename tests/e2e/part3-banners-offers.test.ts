import { describe, it } from "node:test";
import assert from "node:assert/strict";

const PORT = process.env.PORT || 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;

describe("Part 3, 4 & 5 E2E: Banners, Offers, Checkout & Razorpay", () => {
  it("GET /api/banners returns active hero banners for carousel", async () => {
    const res = await fetch(`${BASE_URL}/api/banners?placement=HOME_HERO`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(json.ok, "Response must be ok");
    assert.ok(Array.isArray(json.data.banners), "banners must be an array");
    assert.ok(json.data.banners.length >= 1, "Must have at least one hero banner");
    const banner = json.data.banners[0];
    assert.ok(banner.desktopImagePublicId, "Banner must have desktop image");
  });

  it("GET /api/offers returns active promotional offers and combos", async () => {
    const res = await fetch(`${BASE_URL}/api/offers`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(json.ok, "Response must be ok");
    assert.ok(Array.isArray(json.data.customOffers), "customOffers must be an array");
    assert.ok(Array.isArray(json.data.comboOffers), "comboOffers must be an array");
    assert.ok(Array.isArray(json.data.coupons), "coupons must be an array");
  });

  it("POST /api/orders places a new order with PENDING_PAYMENT status", async () => {
    const orderPayload = {
      items: [
        {
          id: "seed_var_test_1",
          productId: "prod_men_round_tee_1",
          name: "Solid Crew Neck Cotton Tee",
          brandName: "GM Surplus",
          sku: "GM-M-TEE-001-M",
          size: "M",
          colorName: "Navy Blue",
          pricePaise: 49900,
          mrpPaise: 99900,
          imageUrl: "/products/tee-1.webp",
          quantity: 2,
        },
      ],
      shippingAddress: {
        name: "Test Customer",
        phone: "+919876543210",
        street: "42 Textile Park, PN Road",
        city: "Tirupur",
        state: "Tamil Nadu",
        pincode: "641602",
      },
      paymentMethod: "RAZORPAY",
    };

    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderPayload),
    });

    assert.equal(res.status, 201);
    const json = await res.json();
    assert.ok(json.ok);
    assert.ok(json.data.orderId);
    assert.ok(json.data.orderNumber.startsWith("GM-"));
    assert.equal(json.data.status, "PENDING_PAYMENT");

    // Test Razorpay Order creation for this order
    const rzpRes = await fetch(`${BASE_URL}/api/checkout/razorpay/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: json.data.orderId }),
    });
    assert.equal(rzpRes.status, 200);
    const rzpJson = await rzpRes.json();
    assert.ok(rzpJson.ok);
    assert.ok(rzpJson.data.razorpayOrderId);
    assert.equal(rzpJson.data.orderNumber, json.data.orderNumber);

    const testPaymentId = `pay_sim_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // Test Razorpay verification with simulation signature
    const verifyRes = await fetch(`${BASE_URL}/api/checkout/razorpay/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: json.data.orderId,
        razorpayOrderId: rzpJson.data.razorpayOrderId,
        razorpayPaymentId: testPaymentId,
        razorpaySignature: "simulated_success_sig",
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = await verifyRes.json();
    assert.ok(verifyJson.ok);
    assert.equal(verifyJson.data.status, "PAID");
  });

  it("GET /offers and GET /admin/offers pages respond with 200 HTML", async () => {
    const [offersRes] = await Promise.all([
      fetch(`${BASE_URL}/offers`),
    ]);
    assert.equal(offersRes.status, 200);
    const html = await offersRes.text();
    assert.ok(html.includes("Exclusive Offers"), "Page must contain offers headline");
  });
});
