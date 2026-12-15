import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { BannersClientManager } from "@/components/admin/banners-client-manager";
import { resolveBannerImageUrl } from "@/lib/banners/banner-utils";

export const metadata: Metadata = {
  title: "Hero Banners Management",
};

export const dynamic = "force-dynamic";

export default async function AdminBannersPage() {
  await requireAdminPage("offers.view");
  const [banners, categories] = await Promise.all([
    prisma.banner.findMany({
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    }),
    prisma.category.findMany({
      where: { isDeleted: false },
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedBanners = banners.map((b) => ({
    ...b,
    desktopImagePublicId: resolveBannerImageUrl(b.desktopImagePublicId),
    mobileImagePublicId: resolveBannerImageUrl(b.mobileImagePublicId),
    startsAt: b.startsAt ? b.startsAt.toISOString() : null,
    endsAt: b.endsAt ? b.endsAt.toISOString() : null,
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <BannersClientManager initialBanners={serializedBanners} categories={categories} />
    </div>
  );
}
