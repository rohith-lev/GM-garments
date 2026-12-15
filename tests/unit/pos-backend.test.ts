import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasPermission } from "../../src/lib/auth/permissions";
import { signPosToken, verifyPosToken } from "../../src/lib/pos/auth";
import { isAllowedPosOrigin } from "../../src/lib/pos/cors";

describe("POS Phase 1: Auth, Permissions & CORS", () => {
  it("grants POS billing permissions to STAFF/MANAGER/OWNER and denies CUSTOMER", () => {
    assert.equal(hasPermission("STAFF", "pos.bill"), true);
    assert.equal(hasPermission("STAFF", "pos.discount.override"), false);
    assert.equal(hasPermission("MANAGER", "pos.discount.override"), true);
    assert.equal(hasPermission("OWNER", "sections.manage"), true);
    assert.equal(hasPermission("CUSTOMER", "pos.bill"), false);
  });

  it("signs and verifies POS Bearer tokens and rejects tampered tokens", () => {
    const { token, expiresAt } = signPosToken({
      userId: "user_cashier_1",
      role: "STAFF",
      name: "Karthik",
      terminalId: "term_1",
      terminalCode: "CNT-1",
      sectionId: "sec_men",
    });

    assert.ok(expiresAt.getTime() > Date.now());
    const claims = verifyPosToken(token);
    assert.ok(claims);
    assert.equal(claims.sub, "user_cashier_1");
    assert.equal(claims.role, "STAFF");
    assert.equal(claims.terminalCode, "CNT-1");
    assert.equal(claims.sectionId, "sec_men");

    const tampered = `${token.slice(0, -4)}AAAA`;
    assert.equal(verifyPosToken(tampered), null);
    assert.equal(verifyPosToken("not-a-jwt"), null);
  });

  it("validates POS origins strictly", () => {
    assert.equal(isAllowedPosOrigin("https://evil.example.com"), false);
    assert.equal(isAllowedPosOrigin("not-a-url"), false);
    assert.equal(isAllowedPosOrigin(null), false);
    assert.equal(isAllowedPosOrigin("http://localhost:3001"), true);
  });
});
