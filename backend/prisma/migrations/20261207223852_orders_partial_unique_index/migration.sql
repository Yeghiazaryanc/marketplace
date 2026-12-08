-- DropIndex
DROP INDEX "orders_listing_id_key";

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "stripe_checkout_url" TEXT;

-- CreateIndex
CREATE INDEX "orders_listing_id_idx" ON "orders"("listing_id");

-- Partial unique index: at most one active (PENDING or PAID) order per listing
CREATE UNIQUE INDEX "orders_active_listing_unique_idx"
ON "orders" ("listing_id")
WHERE "status" IN ('PENDING', 'PAID');