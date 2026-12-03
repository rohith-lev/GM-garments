import { prisma } from "@/lib/db";
import { DEFAULT_CATEGORY_CIRCLES } from "@/lib/catalog/category-circles-data";

export interface CategoryCircleRecord {
  id: string;
  name: string;
  href: string;
  imageUrl: string;
  subtitle: string | null;
  badge: string | null;
  isOffer: boolean;
  position: number;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const categoryCirclesService = {
  async findMany(where?: { isActive?: boolean }): Promise<CategoryCircleRecord[]> {
    try {
      if ((prisma as any).categoryCircle?.findMany) {
        return await (prisma as any).categoryCircle.findMany({
          where,
          orderBy: [{ priority: "desc" }, { position: "asc" }, { createdAt: "asc" }],
        });
      }

      // Fallback for active dev server processes before restart
      let sql = `SELECT * FROM "CategoryCircle"`;
      if (where?.isActive !== undefined) {
        sql += ` WHERE "isActive" = ${where.isActive ? "TRUE" : "FALSE"}`;
      }
      sql += ` ORDER BY priority DESC, position ASC, "createdAt" ASC`;

      const rows = (await prisma.$queryRawUnsafe(sql)) as any[];
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        href: r.href,
        imageUrl: r.imageUrl,
        subtitle: r.subtitle ?? null,
        badge: r.badge ?? null,
        isOffer: Boolean(r.isOffer),
        position: Number(r.position) || 0,
        priority: Number(r.priority) || 0,
        isActive: Boolean(r.isActive),
        createdAt: r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt),
        updatedAt: r.updatedAt instanceof Date ? r.updatedAt : new Date(r.updatedAt),
      }));
    } catch (err) {
      console.error("categoryCirclesService.findMany error:", err);
      return [];
    }
  },

  async findUnique(id: string): Promise<CategoryCircleRecord | null> {
    try {
      if ((prisma as any).categoryCircle?.findUnique) {
        return await (prisma as any).categoryCircle.findUnique({ where: { id } });
      }

      const rows = (await prisma.$queryRawUnsafe(
        `SELECT * FROM "CategoryCircle" WHERE id = $1 LIMIT 1`,
        id,
      )) as any[];
      const r = rows[0];
      if (!r) return null;

      return {
        id: r.id,
        name: r.name,
        href: r.href,
        imageUrl: r.imageUrl,
        subtitle: r.subtitle ?? null,
        badge: r.badge ?? null,
        isOffer: Boolean(r.isOffer),
        position: Number(r.position) || 0,
        priority: Number(r.priority) || 0,
        isActive: Boolean(r.isActive),
        createdAt: r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt),
        updatedAt: r.updatedAt instanceof Date ? r.updatedAt : new Date(r.updatedAt),
      };
    } catch (err) {
      console.error("categoryCirclesService.findUnique error:", err);
      return null;
    }
  },

  async count(where?: { isActive?: boolean }): Promise<number> {
    try {
      if ((prisma as any).categoryCircle?.count) {
        return await (prisma as any).categoryCircle.count({ where });
      }

      let sql = `SELECT COUNT(*)::int as total FROM "CategoryCircle"`;
      if (where?.isActive !== undefined) {
        sql += ` WHERE "isActive" = ${where.isActive ? "TRUE" : "FALSE"}`;
      }

      const res = (await prisma.$queryRawUnsafe(sql)) as any[];
      return Number(res[0]?.total ?? 0);
    } catch {
      return 0;
    }
  },

  async create(data: {
    id?: string;
    name: string;
    href: string;
    imageUrl: string;
    subtitle?: string | null;
    badge?: string | null;
    isOffer?: boolean;
    position?: number;
    priority?: number;
    isActive?: boolean;
  }): Promise<CategoryCircleRecord> {
    const id = data.id || `circle_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const position = data.position ?? (await this.count());
    const priority = data.priority ?? 0;
    const isOffer = Boolean(data.isOffer);
    const isActive = data.isActive ?? true;

    if ((prisma as any).categoryCircle?.create) {
      return await (prisma as any).categoryCircle.create({
        data: {
          id,
          name: data.name,
          href: data.href,
          imageUrl: data.imageUrl,
          subtitle: data.subtitle || null,
          badge: data.badge || null,
          isOffer,
          position,
          priority,
          isActive,
        },
      });
    }

    const rows = (await prisma.$queryRawUnsafe(
      `INSERT INTO "CategoryCircle" ("id", "name", "href", "imageUrl", "subtitle", "badge", "isOffer", "position", "priority", "isActive", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING *`,
      id,
      data.name,
      data.href,
      data.imageUrl,
      data.subtitle || null,
      data.badge || null,
      isOffer,
      position,
      priority,
      isActive,
    )) as any[];

    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      href: r.href,
      imageUrl: r.imageUrl,
      subtitle: r.subtitle,
      badge: r.badge,
      isOffer: Boolean(r.isOffer),
      position: Number(r.position),
      priority: Number(r.priority),
      isActive: Boolean(r.isActive),
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    };
  },

  async update(id: string, data: Partial<CategoryCircleRecord>): Promise<CategoryCircleRecord> {
    if ((prisma as any).categoryCircle?.update) {
      return await (prisma as any).categoryCircle.update({
        where: { id },
        data,
      });
    }

    const existing = await this.findUnique(id);
    if (!existing) throw new Error("Category circle not found");

    const merged = { ...existing, ...data };

    const rows = (await prisma.$queryRawUnsafe(
      `UPDATE "CategoryCircle"
       SET "name" = $2, "href" = $3, "imageUrl" = $4, "subtitle" = $5, "badge" = $6,
           "isOffer" = $7, "priority" = $8, "isActive" = $9, "updatedAt" = NOW()
       WHERE id = $1
       RETURNING *`,
      id,
      merged.name,
      merged.href,
      merged.imageUrl,
      merged.subtitle || null,
      merged.badge || null,
      Boolean(merged.isOffer),
      Number(merged.priority),
      Boolean(merged.isActive),
    )) as any[];

    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      href: r.href,
      imageUrl: r.imageUrl,
      subtitle: r.subtitle,
      badge: r.badge,
      isOffer: Boolean(r.isOffer),
      position: Number(r.position),
      priority: Number(r.priority),
      isActive: Boolean(r.isActive),
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    };
  },

  async delete(id: string): Promise<boolean> {
    if ((prisma as any).categoryCircle?.delete) {
      await (prisma as any).categoryCircle.delete({ where: { id } });
      return true;
    }

    await prisma.$executeRawUnsafe(`DELETE FROM "CategoryCircle" WHERE id = $1`, id);
    return true;
  },

  async reorder(items: Array<{ id: string; priority: number }>): Promise<void> {
    if ((prisma as any).categoryCircle?.update) {
      await prisma.$transaction(
        items.map((item) =>
          (prisma as any).categoryCircle.update({
            where: { id: item.id },
            data: { priority: item.priority },
          }),
        ),
      );
      return;
    }

    for (const item of items) {
      await prisma.$executeRawUnsafe(
        `UPDATE "CategoryCircle" SET priority = $2, "updatedAt" = NOW() WHERE id = $1`,
        item.id,
        item.priority,
      );
    }
  },

  async ensureDefaultSeed(): Promise<CategoryCircleRecord[]> {
    const existing = await this.findMany();
    if (existing.length > 0) return existing;

    for (let i = 0; i < DEFAULT_CATEGORY_CIRCLES.length; i++) {
      const d = DEFAULT_CATEGORY_CIRCLES[i]!;
      await this.create({
        id: d.id,
        name: d.name,
        href: d.href,
        imageUrl: d.imageUrl,
        subtitle: d.subtitle || null,
        badge: d.badge || null,
        isOffer: Boolean(d.isOffer),
        position: i,
        priority: (DEFAULT_CATEGORY_CIRCLES.length - i) * 10,
        isActive: true,
      });
    }

    return await this.findMany();
  },
};

