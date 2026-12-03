import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";

test("Category Circles Management & Persistence", async (t) => {
  await t.test("fetches all active category circles with Flipkart-style data", async () => {
    const circles = await categoryCirclesService.findMany({ isActive: true });
    assert.ok(circles.length >= 12, `Expected at least 12 circles, got ${circles.length}`);
    const topOffers = circles.find((c) => c.name.toLowerCase().includes("top offer") || c.id === "top-offers");
    assert.ok(topOffers, "Should have top offers circle");
    assert.equal(topOffers.isOffer, true);
  });

  await t.test("creates, updates, and deletes a custom category circle safely", async () => {
    const tempCircle = await categoryCirclesService.create({
      id: `test-circle-${Date.now()}`,
      name: "Kids Wear Test",
      href: "/products?category=kids",
      imageUrl: "/brand/gm-official-badge-cropped.png",
      subtitle: "New Arrivals",
      badge: "NEW",
      isOffer: false,
      priority: 999,
      isActive: true,
    });

    assert.equal(tempCircle.name, "Kids Wear Test");
    assert.equal(tempCircle.badge, "NEW");

    // Update
    const updated = await categoryCirclesService.update(tempCircle.id, {
      subtitle: "Flat 20% Off",
      isOffer: true,
    });
    assert.equal(updated.subtitle, "Flat 20% Off");
    assert.equal(updated.isOffer, true);

    // Clean up
    await categoryCirclesService.delete(tempCircle.id);
    const checkDeleted = await categoryCirclesService.findUnique(tempCircle.id);
    assert.equal(checkDeleted, null);
  });
});

test("Order Fulfillment, Courier Tracking & Logistics Workflow", async (t) => {
  let testOrderId: string | null = null;

  await t.test("has existing orders in the database", async () => {
    const orders = await prisma.order.findMany({
      include: { items: true },
      take: 5,
    });
    assert.ok(orders.length > 0, "Database should have existing orders");
    testOrderId = orders[0]!.id;
  });

  await t.test("admin updates order logistics (carrier, tracking, status transitions)", async () => {
    if (!testOrderId) return;

    const originalOrder = await prisma.order.findUnique({
      where: { id: testOrderId },
    });
    assert.ok(originalOrder, "Order exists");

    // Simulate Admin packaging order
    const packed = await prisma.order.update({
      where: { id: testOrderId },
      data: {
        status: "PACKED",
        packedAt: new Date(),
        internalNote: "Quality checked and sealed in Tirupur central facility",
      },
    });
    assert.equal(packed.status, "PACKED");
    assert.ok(packed.packedAt);

    // Simulate Admin adding courier and dispatching
    const shipped = await prisma.order.update({
      where: { id: testOrderId },
      data: {
        status: "SHIPPED",
        carrier: "Delhivery Surface",
        trackingNumber: "DLH987654321IN",
        trackingUrl: "https://www.delhivery.com/track/package/DLH987654321IN",
        shippedAt: new Date(),
      },
    });
    assert.equal(shipped.status, "SHIPPED");
    assert.equal(shipped.carrier, "Delhivery Surface");
    assert.equal(shipped.trackingNumber, "DLH987654321IN");

    // Record audit status history
    const history = await prisma.orderStatusHistory.create({
      data: {
        orderId: testOrderId,
        fromStatus: "PACKED",
        toStatus: "SHIPPED",
        note: "Dispatched via Delhivery pickup vehicle",
      },
    });
    assert.equal(history.toStatus, "SHIPPED");

    // Restore original status
    await prisma.order.update({
      where: { id: testOrderId },
      data: {
        status: originalOrder.status,
        carrier: originalOrder.carrier,
        trackingNumber: originalOrder.trackingNumber,
        trackingUrl: originalOrder.trackingUrl,
        internalNote: originalOrder.internalNote,
      },
    });
  });
});

