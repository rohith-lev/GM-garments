import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasPermission, isAdminRole } from "../../src/lib/auth/permissions";

describe("Role and Permission Matrix", () => {
  it("identifies admin roles correctly", () => {
    assert.equal(isAdminRole("OWNER"), true);
    assert.equal(isAdminRole("MANAGER"), true);
    assert.equal(isAdminRole("STAFF"), true);
    assert.equal(isAdminRole("CUSTOMER"), false);
  });

  it("enforces OWNER superuser permissions", () => {
    assert.equal(hasPermission("OWNER", "dashboard.view"), true);
    assert.equal(hasPermission("OWNER", "orders.manage"), true);
    assert.equal(hasPermission("OWNER", "products.manage"), true);
    assert.equal(hasPermission("OWNER", "roles.manage"), true);
    assert.equal(hasPermission("OWNER", "audit.view"), true);
    assert.equal(hasPermission("OWNER", "settings.manage"), true);
  });

  it("enforces MANAGER role restrictions", () => {
    assert.equal(hasPermission("MANAGER", "dashboard.view"), true);
    assert.equal(hasPermission("MANAGER", "orders.manage"), true);
    assert.equal(hasPermission("MANAGER", "products.manage"), true);
    // Manager cannot manage roles or system settings
    assert.equal(hasPermission("MANAGER", "roles.manage"), false);
    assert.equal(hasPermission("MANAGER", "settings.manage"), false);
  });

  it("enforces STAFF role restrictions", () => {
    assert.equal(hasPermission("STAFF", "dashboard.view"), true);
    assert.equal(hasPermission("STAFF", "orders.view"), true);
    assert.equal(hasPermission("STAFF", "inventory.manage"), true);
    assert.equal(hasPermission("STAFF", "offers.view"), true);
    // Staff cannot refund, edit settings, manage offers, or manage roles
    assert.equal(hasPermission("STAFF", "refunds.manage"), false);
    assert.equal(hasPermission("STAFF", "offers.manage"), false);
    assert.equal(hasPermission("STAFF", "roles.manage"), false);
  });

  it("denies all admin permissions to CUSTOMER", () => {
    assert.equal(hasPermission("CUSTOMER", "dashboard.view"), false);
    assert.equal(hasPermission("CUSTOMER", "orders.view"), false);
    assert.equal(hasPermission("CUSTOMER", "products.view"), false);
  });
});

