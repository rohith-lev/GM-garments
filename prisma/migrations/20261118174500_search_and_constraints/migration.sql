-- Search extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Keep the product search vector in sync with the application-maintained search text.
CREATE OR REPLACE FUNCTION "update_product_search_vector"()
RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('simple', coalesce(NEW."name", '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW."searchText", '')), 'B');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Product_search_vector_trigger"
BEFORE INSERT OR UPDATE OF "name", "searchText" ON "Product"
FOR EACH ROW EXECUTE FUNCTION "update_product_search_vector"();

UPDATE "Product"
SET "searchVector" =
  setweight(to_tsvector('simple', coalesce("name", '')), 'A') ||
  setweight(to_tsvector('simple', coalesce("searchText", '')), 'B');

CREATE INDEX "Product_search_vector_idx" ON "Product" USING GIN ("searchVector");
CREATE INDEX "Product_name_trgm_idx" ON "Product" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "Product_search_text_trgm_idx" ON "Product" USING GIN ("searchText" gin_trgm_ops);
CREATE INDEX "ProductVariant_sku_trgm_idx" ON "ProductVariant" USING GIN ("sku" gin_trgm_ops);

-- Partial indexes for the frequent storefront and admin queries.
CREATE INDEX "Product_published_listing_idx"
  ON "Product" ("categoryId", "minPricePaise", "createdAt")
  WHERE "status" = 'PUBLISHED';
CREATE INDEX "Product_published_trending_idx"
  ON "Product" ("soldCount" DESC, "ratingAvg" DESC)
  WHERE "status" = 'PUBLISHED' AND "isTrending" = true;
CREATE INDEX "Offer_live_priority_idx"
  ON "Offer" ("priority" DESC, "startsAt", "endsAt")
  WHERE "isActive" = true;
CREATE INDEX "Banner_live_placement_idx"
  ON "Banner" ("placement", "position")
  WHERE "isActive" = true;
CREATE INDEX "Inventory_low_stock_idx"
  ON "Inventory" (("onHand" - "reserved"))
  WHERE ("onHand" - "reserved") <= "lowStockThreshold";

-- Database-enforced invariants.
ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_on_hand_non_negative" CHECK ("onHand" >= 0),
  ADD CONSTRAINT "Inventory_reserved_non_negative" CHECK ("reserved" >= 0),
  ADD CONSTRAINT "Inventory_reserved_lte_on_hand" CHECK ("reserved" <= "onHand");
ALTER TABLE "CartItem"
  ADD CONSTRAINT "CartItem_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "StockReservation"
  ADD CONSTRAINT "StockReservation_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_total_non_negative" CHECK ("totalPaise" >= 0);
ALTER TABLE "Review"
  ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);

-- Human-readable order and invoice numbers.
CREATE SEQUENCE IF NOT EXISTS "order_number_seq" START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS "invoice_number_seq" START WITH 1 INCREMENT BY 1;
