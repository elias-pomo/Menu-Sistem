-- CreateEnum
CREATE TYPE "SaleUnit" AS ENUM ('UNIT', 'WEIGHT');

-- AlterTable
ALTER TABLE "business" ADD COLUMN     "whatsapp_orders" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "order_item" ADD COLUMN     "sale_unit" "SaleUnit" NOT NULL DEFAULT 'UNIT';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "code" VARCHAR(40),
ADD COLUMN     "sale_unit" "SaleUnit" NOT NULL DEFAULT 'UNIT';


-- A mano: cantidad por ítem de 1 a 100 (50 unidades o 5 kg en pasos de 50 g; el tope fino lo valida la app).
ALTER TABLE "order_item" DROP CONSTRAINT "order_item_quantity_range";
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_quantity_range" CHECK ("quantity" BETWEEN 1 AND 100);

-- Código único por negocio entre los productos no archivados.
CREATE UNIQUE INDEX "product_code_key" ON "product" ("business_id", "code") WHERE "code" IS NOT NULL AND "archived_at" IS NULL;
