-- Migration to add trackStock field to products table
-- This migration is safe and backward compatible

-- Add the trackStock column with default false
ALTER TABLE "products" ADD COLUMN "track_stock" BOOLEAN NOT NULL DEFAULT false;

-- Create index for better performance when filtering by trackStock
CREATE INDEX "idx_products_track_stock" ON "products" ("track_stock");

-- Optional: Update existing products that should track stock
-- You can uncomment and customize these based on your business needs:

-- UPDATE "products" SET "track_stock" = true 
-- WHERE "name" ILIKE '%food%' OR "name" ILIKE '%drink%' OR "name" ILIKE '%beverage%';

-- UPDATE "products" SET "track_stock" = true
-- WHERE "category_id" IN (
--   SELECT "id" FROM "categories" 
--   WHERE "name" IN ('Food', 'Beverages', 'Merchandise', 'Products')
-- );