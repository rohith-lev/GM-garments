import { describe, it } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3100";

describe("POS End-to-End: Staff Creation, Login, Billing, Override PIN & Return", () => {
  it("runs complete Owner setup -> Staff POS login -> Scan -> Bill -> Idempotency -> Return -> Deactivate", async () => {
    // 1. Owner logs in to Admin
    const loginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        email: "owner@gmgarments.local",
        password: process.env.SEED_ADMIN_PASSWORD || "ChangeMe-Phase2!123",
      }),
    });
    assert.equal(loginRes.status, 200, "Owner admin login must succeed");
    const adminCookie = (loginRes.headers.get("set-cookie") || "").split(";")[0]!;
    assert.ok(adminCookie, "Must receive admin cookie");

    const suffix = Date.now().toString(36).toUpperCase();

    // 2. Owner creates a Section, Counter, Manager Override PIN, and STAFF employee
    const secRes = await fetch(`${BASE_URL}/api/admin/sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: adminCookie },
      body: JSON.stringify({ name: `Men Test ${suffix}`, code: `M${suffix.slice(-5)}`, floor: "Ground" }),
    });
    assert.equal(secRes.status, 201, "Create section must succeed");
    const secJson = await secRes.json();
    const section = secJson.data.section;

    const termRes = await fetch(`${BASE_URL}/api/admin/terminals`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: adminCookie },
      body: JSON.stringify({
        name: `Counter ${suffix}`,
        code: `C${suffix.slice(-5)}`,
        defaultSectionId: section.id,
        invoicePrefix: "POST",
      }),
    });
    assert.equal(termRes.status, 201, "Create terminal must succeed");
    const termJson = await termRes.json();
    const terminal = termJson.data.terminal;

    const pinRes = await fetch(`${BASE_URL}/api/admin/pos/override-pin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: adminCookie },
      body: JSON.stringify({ pin: "4589" }),
    });
    assert.equal(pinRes.status, 200, "Setting manager override PIN must succeed");

    const staffEmail = `cashier.${suffix.toLowerCase()}@gmgarments.local`;
    const staffPassword = "CashierPass!2026";
    const staffRes = await fetch(`${BASE_URL}/api/admin/staff`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: adminCookie },
      body: JSON.stringify({
        name: `Cashier ${suffix}`,
        email: staffEmail,
        role: "STAFF",
        password: staffPassword,
      }),
    });
    assert.equal(staffRes.status, 201, "Create STAFF employee must succeed");
    const staffJson = await staffRes.json();
    const staff = staffJson.data.employee;

    // 3. STAFF logs into POS with Counter Code
    const posLoginRes = await fetch(`${BASE_URL}/api/pos/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: staffEmail,
        password: staffPassword,
        terminalCode: terminal.code,
      }),
    });
    assert.equal(posLoginRes.status, 200, "STAFF POS login must succeed");
    const posLoginJson = await posLoginRes.json();
    const posToken = posLoginJson.data.token as string;
    assert.ok(posToken);
    assert.equal(posLoginJson.data.employee.id, staff.id);
    assert.equal(posLoginJson.data.terminal.id, terminal.id);
    assert.equal(posLoginJson.data.section.id, section.id);

    // 4. Lookup an in-stock product variant
    const lookupRes = await fetch(`${BASE_URL}/api/pos/products/lookup?q=shirt`, {
      headers: { Authorization: `Bearer ${posToken}` },
    });
    assert.equal(lookupRes.status, 200);
    const lookupJson = await lookupRes.json();
    const item = lookupJson.data.items.find((x: { available: number }) => x.available >= 2);
    assert.ok(item, "Must find an in-stock garment via POS lookup");
    const initialAvailable = item.available as number;

    // 5. Ad-hoc discount without Manager PIN must be rejected for STAFF
    const billKey = `pos_e2e_${Date.now()}`;
    const blockedRes = await fetch(`${BASE_URL}/api/pos/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${posToken}`,
        "X-Idempotency-Key": billKey,
      },
      body: JSON.stringify({
        items: [{ variantId: item.variantId, quantity: 1 }],
        extraDiscountPaise: 500,
        payments: [{ method: "CASH", amountPaise: item.pricePaise }],
      }),
    });
    assert.equal(blockedRes.status, 403, "STAFF ad-hoc discount without Manager PIN must fail");

    // 6. Evaluate authoritative server pricing (handles automatic offers & GST) and complete bill
    const evalRes = await fetch(`${BASE_URL}/api/pos/pricing/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${posToken}`,
      },
      body: JSON.stringify({
        items: [{ variantId: item.variantId, quantity: 1 }],
      }),
    });
    assert.equal(evalRes.status, 200, "POS pricing evaluate must succeed");
    const evalJson = await evalRes.json();

    const billRes = await fetch(`${BASE_URL}/api/pos/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${posToken}`,
        "X-Idempotency-Key": billKey,
      },
      body: JSON.stringify({
        items: [{ variantId: item.variantId, quantity: 1 }],
        customerPhone: "+919876543210",
        payments: [{ method: "CASH", amountPaise: evalJson.data.totalPaise }],
      }),
    });
    assert.equal(billRes.status, 201, "POS bill creation must succeed");
    const billJson = await billRes.json();
    const posOrder = billJson.data.order;
    assert.equal(posOrder.channel, "POS");
    assert.equal(posOrder.billedBy.id, staff.id);
    assert.equal(posOrder.section.id, section.id);
    assert.equal(posOrder.terminal.id, terminal.id);
    assert.equal(posOrder.cgstPaise + posOrder.sgstPaise, posOrder.taxPaise);

    // 7. Replay idempotency key must not double-deduct
    const replayRes = await fetch(`${BASE_URL}/api/pos/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${posToken}`,
        "X-Idempotency-Key": billKey,
      },
      body: JSON.stringify({
        items: [{ variantId: item.variantId, quantity: 1 }],
        payments: [{ method: "CASH", amountPaise: posOrder.totalPaise }],
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayJson = await replayRes.json();
    assert.equal(replayJson.data.replayed, true);
    assert.equal(replayJson.data.order.id, posOrder.id);

    // Verify stock deducted by exactly 1
    const afterSaleLookup = await fetch(
      `${BASE_URL}/api/pos/products/lookup?q=${encodeURIComponent(item.sku)}`,
      { headers: { Authorization: `Bearer ${posToken}` } },
    );
    const afterSaleJson = await afterSaleLookup.json();
    const afterItem = afterSaleJson.data.items.find(
      (x: { variantId: string }) => x.variantId === item.variantId,
    );
    assert.equal(afterItem.available, initialAvailable - 1);

    // 8. Process in-store return and verify stock restored
    const retRes = await fetch(`${BASE_URL}/api/pos/orders/${posOrder.id}/return`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${posToken}`,
      },
      body: JSON.stringify({
        items: [{ orderItemId: posOrder.items[0].id, quantity: 1 }],
        reason: "E2E return test",
      }),
    });
    assert.equal(retRes.status, 200, "In-store POS return must succeed");
    const retJson = await retRes.json();
    assert.equal(retJson.data.orderStatus, "RETURNED");

    const afterRetLookup = await fetch(
      `${BASE_URL}/api/pos/products/lookup?q=${encodeURIComponent(item.sku)}`,
      { headers: { Authorization: `Bearer ${posToken}` } },
    );
    const afterRetJson = await afterRetLookup.json();
    const restoredItem = afterRetJson.data.items.find(
      (x: { variantId: string }) => x.variantId === item.variantId,
    );
    assert.equal(restoredItem.available, initialAvailable);

    // 9. Deactivate STAFF employee and verify POS token is immediately rejected
    const deactRes = await fetch(`${BASE_URL}/api/admin/staff/${staff.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: adminCookie },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(deactRes.status, 200);

    const revokedRes = await fetch(`${BASE_URL}/api/pos/auth/me`, {
      headers: { Authorization: `Bearer ${posToken}` },
    });
    assert.equal(revokedRes.status, 401, "Deactivated employee POS token must be rejected");

    // 10. Cleanup test terminal & section
    await fetch(`${BASE_URL}/api/admin/terminals/${terminal.id}`, {
      method: "DELETE",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
    });
    await fetch(`${BASE_URL}/api/admin/sections/${section.id}`, {
      method: "DELETE",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
    });
  });
});
