-- Envío por zona, stock por cantidad, cupones, y presupuesto, diagnóstico y garantía del taller. Solo agrega.
-- CreateEnum
CREATE TYPE "RepairQuoteStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CouponKind" AS ENUM ('PERCENT', 'AMOUNT');

-- AlterTable
ALTER TABLE "business" ADD COLUMN     "diagnosis_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "repair_warranty_days" SMALLINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "customer_order" ADD COLUMN     "coupon_code" VARCHAR(20),
ADD COLUMN     "coupon_id" UUID,
ADD COLUMN     "discount_cents" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "order_item" ADD COLUMN     "stock_taken" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "stock" INTEGER;

-- AlterTable
ALTER TABLE "repair" ADD COLUMN     "diagnosis_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "quote_answered_at" TIMESTAMPTZ(3),
ADD COLUMN     "quote_items" JSONB,
ADD COLUMN     "quote_note" VARCHAR(300),
ADD COLUMN     "quote_status" "RepairQuoteStatus",
ADD COLUMN     "quoted_at" TIMESTAMPTZ(3),
ADD COLUMN     "warranty_until" DATE;

-- CreateTable
CREATE TABLE "delivery_zone" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "fee_cents" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL DEFAULT 0,

    CONSTRAINT "delivery_zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "kind" "CouponKind" NOT NULL,
    "value" INTEGER NOT NULL,
    "min_order_cents" INTEGER NOT NULL DEFAULT 0,
    "max_uses" INTEGER,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "once_per_customer" BOOLEAN NOT NULL DEFAULT false,
    "expires_on" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "coupon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "delivery_zone_business_id_position_idx" ON "delivery_zone"("business_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_business_id_id_key" ON "coupon"("business_id", "id");

-- AddForeignKey
ALTER TABLE "delivery_zone" ADD CONSTRAINT "delivery_zone_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- Escrito a mano: lo que Prisma no expresa.
ALTER TABLE "business"
  ADD CONSTRAINT "business_repair_settings_range" CHECK ("diagnosis_fee_cents" >= 0 AND "repair_warranty_days" BETWEEN 0 AND 730);

ALTER TABLE "delivery_zone"
  ADD CONSTRAINT "delivery_zone_fee_positive" CHECK ("fee_cents" >= 0);

ALTER TABLE "product"
  ADD CONSTRAINT "product_stock_positive" CHECK ("stock" IS NULL OR "stock" >= 0);

ALTER TABLE "coupon"
  ADD CONSTRAINT "coupon_code_format" CHECK ("code" ~ '^[A-Z0-9]{3,20}$'),
  ADD CONSTRAINT "coupon_value_range" CHECK ("value" > 0 AND ("kind" = 'AMOUNT' OR "value" <= 100)),
  ADD CONSTRAINT "coupon_min_order_positive" CHECK ("min_order_cents" >= 0),
  ADD CONSTRAINT "coupon_uses" CHECK ("used_count" >= 0 AND ("max_uses" IS NULL OR "max_uses" > 0));
CREATE UNIQUE INDEX "coupon_business_id_code_vigente_key" ON "coupon" ("business_id", "code") WHERE "archived_at" IS NULL;

-- El descuento sale de los productos, nunca del envío.
ALTER TABLE "customer_order" DROP CONSTRAINT "customer_order_total";
ALTER TABLE "customer_order"
  ADD CONSTRAINT "customer_order_discount_range" CHECK ("discount_cents" >= 0 AND "discount_cents" <= "subtotal_cents"),
  ADD CONSTRAINT "customer_order_total" CHECK ("total_cents" = "subtotal_cents" - "discount_cents" + "delivery_fee_cents");
CREATE INDEX "customer_order_coupon_idx" ON "customer_order" ("business_id", "coupon_id") WHERE "coupon_id" IS NOT NULL;
CREATE TRIGGER "customer_order_coupon_same_business" BEFORE INSERT OR UPDATE OF "business_id", "coupon_id" ON "customer_order"
  FOR EACH ROW EXECUTE FUNCTION "assert_same_business_ref"('coupon', 'coupon_id');

ALTER TABLE "repair"
  ADD CONSTRAINT "repair_diagnosis_fee_positive" CHECK ("diagnosis_fee_cents" >= 0),
  ADD CONSTRAINT "repair_quote_consistent" CHECK (("quote_status" IS NULL) = ("quote_items" IS NULL));
