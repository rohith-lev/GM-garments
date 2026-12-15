-- CreateTable
CREATE TABLE "CategoryCircle" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "subtitle" TEXT,
    "badge" TEXT,
    "isOffer" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CategoryCircle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CategoryCircle_isActive_position_idx" ON "CategoryCircle"("isActive", "position");

-- CreateIndex
CREATE INDEX "CategoryCircle_priority_position_idx" ON "CategoryCircle"("priority", "position");

