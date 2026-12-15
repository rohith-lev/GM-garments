import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/lib/auth/permissions";
import { STORE_POLICY_INFO } from "@/lib/config/policies";
import { requirePosActor } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");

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

    return withPosCors(
      request,
      apiSuccess({
        employee: {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
          canOverrideDiscount: hasPermission(actor.role, "pos.discount.override"),
        },
        terminalId: actor.terminalId,
        terminalCode: actor.terminalCode,
        sectionId: actor.sectionId,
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
