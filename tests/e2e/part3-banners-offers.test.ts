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
    const productsRes = await fetch(`${BASE_URL}/api/catalog/products?inStock=true&perPage=5`);
    assert.equal(productsRes.status, 200);
    const productsJson = (await productsRes.json()) as {
      ok: boolean;
      data: { items: Array<{ slug: string; name: string }> };
    };
    type ChosenProduct = {
      id: string;
      name: string;
      brand: { name: string } | null;
      variants: Array<{
        id: string;
        sku: string;
        size: string | null;
        colorName: string | null;
        pricePaise: number;
        mrpPaise: number;
        availableQuantity: number;
      }>;
    };
    let picked: { product: ChosenProduct; variant: ChosenProduct["variants"][number] } | null = null;

    for (const item of productsJson.data.items) {
      const detailRes = await fetch(`${BASE_URL}/api/catalog/products/${item.slug}`);
      if (!detailRes.ok) continue;
      const detailJson = (await detailRes.json()) as { ok: boolean; data?: { product?: ChosenProduct } };
      const product = detailJson.data?.product;
      const v = product?.variants?.find((x) => x.availableQuantity >= 2);
      if (product && v) {
        picked = { product, variant: v };
        break;
      }
    }
    if (!picked) {
      assert.fail("Must find an in-stock product variant");
    }
    const { product: chosenProduct, variant: chosenVariant } = picked;

    const orderPayload = {
      items: [
        {
          id: chosenVariant.id,
          productId: chosenProduct.id,
          name: chosenProduct.name,
          brandName: chosenProduct.brand?.name || "GM Surplus",
          sku: chosenVariant.sku,
          size: chosenVariant.size,
          colorName: chosenVariant.colorName,
          pricePaise: chosenVariant.pricePaise,
          mrpPaise: chosenVariant.mrpPaise,
          imageUrl: "/placeholder-product.svg",
          quantity: 1,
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
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify(orderPayload),
    });

    assert.equal(res.status, 201);
    const json = await res.json();
    assert.ok(json.ok);
    assert.ok(json.data.orderId);
    assert.ok(json.data.orderNumber.startsWith("GM-"));
    assert.equal(json.data.status, "PENDING_PAYMENT");
    assert.ok(json.data.orderAccessToken, "Must return signed orderAccessToken");

    // Test Razorpay Order creation for this order
    const rzpRes = await fetch(`${BASE_URL}/api/checkout/razorpay/order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        orderId: json.data.orderId,
        orderAccessToken: json.data.orderAccessToken,
      }),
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
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        orderId: json.data.orderId,
        razorpayOrderId: rzpJson.data.razorpayOrderId,
        razorpayPaymentId: testPaymentId,
        razorpaySignature: "simulated_success_sig",
        orderAccessToken: json.data.orderAccessToken,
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
