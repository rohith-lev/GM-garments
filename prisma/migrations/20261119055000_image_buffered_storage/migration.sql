-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "data" BYTEA;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "mimeType" TEXT DEFAULT 'image/webp';

