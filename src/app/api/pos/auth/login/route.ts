import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { authenticateAdmin } from "@/lib/auth/admin-login";
import { hasPermission } from "@/lib/auth/permissions";
import { STORE_POLICY_INFO } from "@/lib/config/policies";
import { signPosToken } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { ForbiddenError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const posLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid employee email.").toLowerCase(),
  password: z.string().min(1, "Enter your password.").max(200),
  terminalCode: z.string().trim().max(40).optional(),
  sectionCode: z.string().trim().max(40).optional(),
});

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function POST(request: NextRequest) {
  try {
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `pos:login:ip:${meta.rateLimitKey}`,
      limit: 20,
      windowSeconds: 15 * 60,
    });

    const body = await readJson(request);
    const parsed = posLoginSchema.safeParse(body);
    if (!parsed.success) {
      return withPosCors(request, handleApiError(parsed.error));
    }

    await consumeRateLimit({
      key: `pos:login:email:${parsed.data.email}`,
      limit: 10,
      windowSeconds: 15 * 60,
    });

    const user = await authenticateAdmin(
      { email: parsed.data.email, password: parsed.data.password },
      meta,
    );

    if (!hasPermission(user.role, "pos.bill")) {
      throw new ForbiddenError("This account is not authorized for POS billing.");
    }

    const [sections, terminals] = await Promise.all([
      prisma.storeSection.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, code: true, floor: true },
      }),
      prisma.storeTerminal.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          code: true,
          defaultSectionId: true,
          invoicePrefix: true,
        },
      }),
    ]);

    const terminal = parsed.data.terminalCode
      ? terminals.find((t) => t.code.toLowerCase() === parsed.data.terminalCode!.toLowerCase()) ??
        null
      : terminals[0] ?? null;

    const section = parsed.data.sectionCode
      ? sections.find((s) => s.code.toLowerCase() === parsed.data.sectionCode!.toLowerCase()) ??
        null
      : terminal?.defaultSectionId
        ? sections.find((s) => s.id === terminal.defaultSectionId) ?? null
        : sections[0] ?? null;

    const { token, expiresAt } = signPosToken({
      userId: user.id,
      role: user.role,
      name: user.name,
      terminalId: terminal?.id ?? null,
      terminalCode: terminal?.code ?? null,
      sectionId: section?.id ?? null,
    });

    return withPosCors(
      request,
      apiSuccess({
        token,
        expiresAt: expiresAt.toISOString(),
        employee: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          canOverrideDiscount: hasPermission(user.role, "pos.discount.override"),
        },
        terminal,
        section,
        sections,
        terminals,
        store: {
          legalName: STORE_POLICY_INFO.legalName,
          tradeName: STORE_POLICY_INFO.tradeName,
          address: STORE_POLICY_INFO.address,
          phone: STORE_POLICY_INFO.phone,
        },
      }),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
