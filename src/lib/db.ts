import "server-only";

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

// Invalidate stale Prisma instance in dev if new models were added after generate
const isPrismaStale =
  globalForPrisma.prisma &&
  (!("categoryCircle" in (globalForPrisma.prisma as any)) ||
    typeof (globalForPrisma.prisma as any).categoryCircle?.findMany !== "function");

if (isPrismaStale && globalForPrisma.prisma) {
  try {
    globalForPrisma.prisma.$disconnect();
  } catch {}
  delete globalForPrisma.prisma;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

globalForPrisma.prisma = prisma;
