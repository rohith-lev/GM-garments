import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireAdminActor } from "@/lib/admin/actor";
import { signUpload } from "@/lib/catalog/media";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";

const signSchema = z.object({
  folder: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/, "Invalid upload folder path.")
    .optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(6).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await requireAdminActor(request, "catalog.manage");

    const body = await readJson(request);
    const parsed = signSchema.safeParse(body ?? {});
    if (!parsed.success) return handleApiError(parsed.error);

    try {
      const signed = signUpload(parsed.data);
      return apiSuccess(signed);
    } catch {
      throw new AppError(
        503,
        "UPLOADS_UNAVAILABLE",
        "Image uploads are not configured on this environment.",
      );
    }
  } catch (error) {
    return handleApiError(error);
  }
}
