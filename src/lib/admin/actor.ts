import "server-only";

import { requireAdmin } from "@/lib/auth/session";
import type { Permission } from "@/lib/auth/permissions";
import type { Role } from "@prisma/client";
import { requestMeta } from "@/lib/security/request-meta";

export type AdminActor = {
  id: string;
  role: Role;
  ipHash: string | null;
  userAgent: string | null;
};

export async function requireAdminActor(
  request: Request,
  permission: Permission = "products.view",
): Promise<AdminActor> {
  const session = await requireAdmin(permission);
  const meta = requestMeta(request);

  return {
    id: session.user.id,
    role: session.user.role,
    ipHash: meta.ipHash,
    userAgent: meta.userAgent,
  };
}
