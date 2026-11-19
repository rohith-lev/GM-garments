import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatPaise, discountPercent, paiseFromRupees } from "../../src/lib/pricing/money";

describe("Pricing and Money Calculations", () => {
  it("converts rupees to paise accurately without floating point drift", () => {
    assert.equal(paiseFromRupees(499), 49900);
    assert.equal(paiseFromRupees(1499.5), 149950);
    assert.equal(paiseFromRupees(0), 0);
  });

  it("calculates percentage discount accurately", () => {
    // 1499 mrp down to 999
    const discount = discountPercent(149900, 99900);
    assert.equal(discount, 33);

    // MRP equals price -> 0%
    assert.equal(discountPercent(100000, 100000), 0);

    // Invalid MRP or price higher than MRP -> 0%
    assert.equal(discountPercent(0, 100000), 0);
    assert.equal(discountPercent(50000, 60000), 0);
  });

  it("formats INR currency in paise and rupee forms", () => {
    const formatted = formatPaise(99900);
    assert.ok(formatted.includes("999"));

    const withPaise = formatPaise(99950, true);
    assert.ok(withPaise.includes("999.50"));
  });
});

