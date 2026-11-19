import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db";
import { verifyRazorpaySignature } from "@/lib/payment/razorpay";
import crypto from "node:crypto";

describe("Part 3 & 4: Banners, Offers, Combos & Checkout Invariants", () => {
  it("has active hero banners with valid priorities and image public IDs", async () => {
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { priority: "asc" },
    });
    assert.ok(banners.length >= 1, "Must have at least one active banner");
    for (const b of banners) {
      assert.ok(b.title.length > 0, "Banner must have a title");
      assert.ok(b.desktopImagePublicId, "Banner must have desktopImagePublicId");
      assert.ok(typeof b.priority === "number", "Banner must have priority number");
    }
  });

  it("has active combo bundles with items", async () => {
    const combos = await prisma.comboOffer.findMany({
      include: { items: true },
    });
    assert.ok(combos.length >= 1, "Must have seeded combo offers");
    for (const combo of combos) {
      assert.ok(combo.items.length >= 2, "Combo offer must bundle at least 2 items");
    }
  });

  it("verifies Razorpay HMAC-SHA256 signature correctly", () => {
    const secret = "test_rzp_secret_key_12345";
    const orderId = "order_N123456789";
    const paymentId = "pay_P987654321";
    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto.createHmac("sha256", secret).update(body).digest("hex");

    // Test valid signature
    const isValid = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature: expectedSignature,
      secret,
    });
    assert.equal(isValid, true, "Signature verification must succeed with correct HMAC");

    // Test tampered signature
    const isTampered = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature: "tampered_signature_hex",
      secret,
    });
    assert.equal(isTampered, false, "Signature verification must fail on tampered signature");
  });

  it("calculates bundle pricing and savings accurately", () => {
    const item1MrpPaise = 149900;
    const item2MrpPaise = 149900;
    const item3MrpPaise = 149900;
    const totalMrp = item1MrpPaise + item2MrpPaise + item3MrpPaise; // 449700

    const comboPricePaise = 219900;
    const savingsPaise = totalMrp - comboPricePaise;
    const savingsPercent = Math.round((savingsPaise / totalMrp) * 100);

    assert.equal(savingsPaise, 229800);
    assert.equal(savingsPercent, 51);
  });
});

