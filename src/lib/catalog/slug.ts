import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

const MAX_SLUG_LENGTH = 80;

export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

  return slug || "item";
}

type SlugOwner = "category" | "brand" | "product" | "tag";

const delegates = {
  category: () => prisma.category,
  brand: () => prisma.brand,
  product: () => prisma.product,
  tag: () => prisma.tag,
} as const;

export async function uniqueSlug(
  owner: SlugOwner,
  desired: string,
  options: { excludeId?: string; tx?: Prisma.TransactionClient } = {},
): Promise<string> {
  const base = slugify(desired);
  const client = options.tx
    ? ({
        category: options.tx.category,
        brand: options.tx.brand,
        product: options.tx.product,
        tag: options.tx.tag,
      }[owner])
    : delegates[owner]();

  let candidate = base;
  let suffix = 2;

  for (;;) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const existing = await (client as any).findFirst({
      where: {
        slug: candidate,
        ...(options.excludeId ? { id: { not: options.excludeId } } : {}),
      },
      select: { id: true },
    });

    if (!existing) return candidate;

    candidate = `${base}-${suffix}`.slice(0, MAX_SLUG_LENGTH);
    suffix += 1;
  }
}
