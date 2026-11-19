import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3000";

describe("Slice 0: End-to-End Auth, Storefront, and Security API Suite", () => {
  before(async () => {
    // Reset rate limits for clean deterministic test runs
    await prisma.rateLimitBucket.deleteMany();
  });

  after(async () => {
    await prisma.$disconnect();
  });
  it("serves storefront root with 200 OK", async () => {
    const res = await fetch(`${BASE_URL}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes("GM Garments") || html.includes("GM"));
  });

  it("serves design system catalogue with 200 OK", async () => {
    const res = await fetch(`${BASE_URL}/design-system`);
    assert.equal(res.status, 200);
  });

  it("redirects unauthenticated admin traffic to /admin/login", async () => {
    const res = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
    assert.ok([302, 303, 307, 308].includes(res.status), `Expected redirect status, got ${res.status}`);
    const location = res.headers.get("location");
    assert.ok(location?.includes("/admin/login"), `Expected redirect to /admin/login, got ${location}`);
  });

  it("authenticates Owner admin and establishes secure session", async () => {
    const loginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        email: "owner@gmgarments.local",
        password: "ChangeMe-Phase2!123",
      }),
    });

    assert.equal(loginRes.status, 200, `Login failed: ${await loginRes.text()}`);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookie.includes("gm_admin_session"), "Must set gm_admin_session cookie");

    // Extract cookie value
    const match = setCookie.match(/gm_admin_session=([^;]+)/);
    assert.ok(match, "Cookie token must match regex");
    const cookieHeader = `gm_admin_session=${match[1]}`;

    // Verify authenticated admin session
    const sessionRes = await fetch(`${BASE_URL}/api/admin/session`, {
      headers: {
        Cookie: cookieHeader,
      },
    });

    assert.equal(sessionRes.status, 200);
    const sessionJson = (await sessionRes.json()) as { ok: boolean; data: { user: { role: string; email: string } } };
    assert.equal(sessionJson.ok, true);
    assert.equal(sessionJson.data.user.role, "OWNER");
    assert.equal(sessionJson.data.user.email, "owner@gmgarments.local");

    // Admin Logout
    const logoutRes = await fetch(`${BASE_URL}/api/admin/auth/logout`, {
      method: "POST",
      headers: {
        Origin: BASE_URL,
        Cookie: cookieHeader,
      },
    });
    assert.equal(logoutRes.status, 200);
  });

  it("executes complete Customer OTP passwordless login flow", async () => {
    // 1. Request OTP
    const reqRes = await fetch(`${BASE_URL}/api/auth/otp/request`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        identifier: "+919876543210",
        channel: "SMS",
      }),
    });

    const reqJson = (await reqRes.json()) as { ok: boolean; data?: { devCode?: string }; error?: unknown };
    assert.equal(reqRes.status, 200, `OTP request failed: ${JSON.stringify(reqJson.error)}`);
    assert.equal(reqJson.ok, true);
    assert.ok(reqJson.data?.devCode, "Dev OTP code must be returned in dev mode");

    // 2. Verify OTP
    const verifyRes = await fetch(`${BASE_URL}/api/auth/otp/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        identifier: "+919876543210",
        code: reqJson.data!.devCode,
      }),
    });

    const verifyJson = (await verifyRes.json()) as { ok: boolean; error?: unknown };
    assert.equal(verifyRes.status, 200, `OTP verify failed: ${JSON.stringify(verifyJson.error)}`);
    assert.equal(verifyJson.ok, true);
    const setCookie = verifyRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookie.includes("gm_session"), "Must set customer gm_session cookie");

    const match = setCookie.match(/gm_session=([^;]+)/);
    assert.ok(match, "Customer cookie token must match regex");
    const cookieHeader = `gm_session=${match[1]}`;

    // 3. Check customer session
    const custSessionRes = await fetch(`${BASE_URL}/api/auth/session`, {
      headers: {
        Cookie: cookieHeader,
      },
    });

    assert.equal(custSessionRes.status, 200);
    const custJson = (await custSessionRes.json()) as { ok: boolean; data: { user: { role: string; phone: string } } };
    assert.equal(custJson.ok, true);
    assert.equal(custJson.data.user.role, "CUSTOMER");
    assert.equal(custJson.data.user.phone, "+919876543210");

    // 4. Customer Logout
    const custLogoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: {
        Origin: BASE_URL,
        Cookie: cookieHeader,
      },
    });
    assert.equal(custLogoutRes.status, 200);
  });
});
