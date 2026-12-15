-- CreateEnum
CREATE TYPE "SalesChannel" AS ENUM ('WEB', 'POS');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentProvider" ADD VALUE 'CASH';
ALTER TYPE "PaymentProvider" ADD VALUE 'UPI';
ALTER TYPE "PaymentProvider" ADD VALUE 'CARD';
ALTER TYPE "PaymentProvider" ADD VALUE 'SPLIT';

-- AlterEnum
ALTER TYPE "StockMovementType" ADD VALUE 'POS_SALE';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "billedById" TEXT,
ADD COLUMN     "cgstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "channel" "SalesChannel" NOT NULL DEFAULT 'WEB',
ADD COLUMN     "igstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sectionId" TEXT,
ADD COLUMN     "sgstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "terminalId" TEXT;

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "barcode" TEXT,
ADD COLUMN     "rackLocation" TEXT,
ADD COLUMN     "sectionId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "overridePinHash" TEXT;

-- CreateTable
CREATE TABLE "StoreSection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "floor" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreTerminal" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "defaultSectionId" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'POS',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreTerminal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoreSection_code_key" ON "StoreSection"("code");

-- CreateIndex
CREATE INDEX "StoreSection_isActive_name_idx" ON "StoreSection"("isActive", "name");

-- CreateIndex
CREATE UNIQUE INDEX "StoreTerminal_code_key" ON "StoreTerminal"("code");

-- CreateIndex
CREATE INDEX "StoreTerminal_isActive_code_idx" ON "StoreTerminal"("isActive", "code");

-- CreateIndex
CREATE INDEX "Order_channel_createdAt_idx" ON "Order"("channel", "createdAt");

-- CreateIndex
CREATE INDEX "Order_billedById_createdAt_idx" ON "Order"("billedById", "createdAt");

-- CreateIndex
CREATE INDEX "Order_sectionId_createdAt_idx" ON "Order"("sectionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_barcode_key" ON "ProductVariant"("barcode");

-- CreateIndex
CREATE INDEX "ProductVariant_sectionId_idx" ON "ProductVariant"("sectionId");

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "StoreSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "StoreSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_terminalId_fkey" FOREIGN KEY ("terminalId") REFERENCES "StoreTerminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_billedById_fkey" FOREIGN KEY ("billedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreTerminal" ADD CONSTRAINT "StoreTerminal_defaultSectionId_fkey" FOREIGN KEY ("defaultSectionId") REFERENCES "StoreSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

