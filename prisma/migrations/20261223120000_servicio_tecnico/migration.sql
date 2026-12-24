-- Servicio técnico: trabajos con precio, solicitudes de reparación y estilo Banco. Se activa por local.
-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('PHONE', 'TABLET');

-- CreateEnum
CREATE TYPE "RepairIntake" AS ENUM ('DROP_OFF', 'HOME_PICKUP');

-- CreateEnum
CREATE TYPE "RepairStatus" AS ENUM ('REQUESTED', 'RECEIVED', 'REPAIRING', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RepairCancelReason" AS ENUM ('NO_PARTS', 'NOT_REPAIRABLE', 'NO_SHOW', 'CUSTOMER_REQUEST', 'DUPLICATE', 'OTHER');

-- AlterEnum
ALTER TYPE "MenuStyle" ADD VALUE 'BANCO';

-- AlterTable
ALTER TABLE "business" ADD COLUMN     "repairs_enabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "repair_service" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(200),
    "price_cents" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "repair_service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "business_date" DATE NOT NULL,
    "public_code" CHAR(4) NOT NULL,
    "public_token" CHAR(22) NOT NULL,
    "client_request_id" UUID NOT NULL,
    "status" "RepairStatus" NOT NULL DEFAULT 'REQUESTED',
    "device_type" "DeviceType" NOT NULL,
    "device_brand" VARCHAR(40) NOT NULL,
    "device_model" VARCHAR(60) NOT NULL,
    "fault" VARCHAR(200) NOT NULL,
    "details" VARCHAR(500),
    "intake" "RepairIntake" NOT NULL,
    "customer_name" VARCHAR(80),
    "customer_phone" VARCHAR(20),
    "address_street" VARCHAR(80),
    "address_neighborhood" VARCHAR(60),
    "address_reference" VARCHAR(120),
    "subtotal_cents" INTEGER NOT NULL,
    "pickup_fee_cents" INTEGER NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "cancel_reason" "RepairCancelReason",
    "cancel_note" VARCHAR(200),
    "anonymized_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_at" TIMESTAMPTZ(3),
    "ready_at" TIMESTAMPTZ(3),
    "delivered_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "repair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair_item" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "repair_id" UUID NOT NULL,
    "service_id" UUID,
    "name" VARCHAR(80) NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL DEFAULT 0,

    CONSTRAINT "repair_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair_status_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "repair_id" UUID NOT NULL,
    "from_status" "RepairStatus",
    "to_status" "RepairStatus" NOT NULL,
    "user_id" UUID,
    "reason" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "repair_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "repair_service_business_id_position_idx" ON "repair_service"("business_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "repair_service_business_id_id_key" ON "repair_service"("business_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "repair_public_token_key" ON "repair"("public_token");

-- CreateIndex
CREATE INDEX "repair_business_id_status_idx" ON "repair"("business_id", "status");

-- CreateIndex
CREATE INDEX "repair_business_id_updated_at_idx" ON "repair"("business_id", "updated_at");

-- CreateIndex
CREATE INDEX "repair_business_id_customer_phone_idx" ON "repair"("business_id", "customer_phone");

-- CreateIndex
CREATE UNIQUE INDEX "repair_business_id_id_key" ON "repair"("business_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "repair_business_id_client_request_id_key" ON "repair"("business_id", "client_request_id");

-- CreateIndex
CREATE UNIQUE INDEX "repair_business_id_business_date_public_code_key" ON "repair"("business_id", "business_date", "public_code");

-- CreateIndex
CREATE INDEX "repair_item_repair_id_position_idx" ON "repair_item"("repair_id", "position");

-- CreateIndex
CREATE INDEX "repair_status_history_repair_id_created_at_idx" ON "repair_status_history"("repair_id", "created_at");

-- AddForeignKey
ALTER TABLE "repair_service" ADD CONSTRAINT "repair_service_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair" ADD CONSTRAINT "repair_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_item" ADD CONSTRAINT "repair_item_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_item" ADD CONSTRAINT "repair_item_business_id_repair_id_fkey" FOREIGN KEY ("business_id", "repair_id") REFERENCES "repair"("business_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_status_history" ADD CONSTRAINT "repair_status_history_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_status_history" ADD CONSTRAINT "repair_status_history_business_id_repair_id_fkey" FOREIGN KEY ("business_id", "repair_id") REFERENCES "repair"("business_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- Escrito a mano: lo que Prisma no expresa.
ALTER TABLE "repair_service"
  ADD CONSTRAINT "repair_service_price_positive" CHECK ("price_cents" >= 0);

ALTER TABLE "repair"
  ADD CONSTRAINT "repair_code_format" CHECK ("public_code" ~ '^[A-Z0-9]{4}$'),
  ADD CONSTRAINT "repair_amounts_positive" CHECK ("subtotal_cents" >= 0 AND "pickup_fee_cents" >= 0),
  ADD CONSTRAINT "repair_total" CHECK ("total_cents" = "subtotal_cents" + "pickup_fee_cents"),
  ADD CONSTRAINT "repair_drop_off_no_fee" CHECK ("intake" = 'HOME_PICKUP' OR "pickup_fee_cents" = 0),
  ADD CONSTRAINT "repair_customer_required" CHECK (
    "anonymized_at" IS NOT NULL OR ("customer_name" IS NOT NULL AND "customer_phone" IS NOT NULL)),
  ADD CONSTRAINT "repair_address_required" CHECK (
    "intake" = 'DROP_OFF' OR "anonymized_at" IS NOT NULL
    OR ("address_street" IS NOT NULL AND "address_neighborhood" IS NOT NULL)),
  ADD CONSTRAINT "repair_cancel_reason" CHECK (("status" = 'CANCELLED') = ("cancel_reason" IS NOT NULL));

ALTER TABLE "repair_item"
  ADD CONSTRAINT "repair_item_price_positive" CHECK ("price_cents" >= 0);

CREATE TRIGGER "repair_item_service_same_business" BEFORE INSERT OR UPDATE OF "business_id", "service_id" ON "repair_item"
  FOR EACH ROW EXECUTE FUNCTION "assert_same_business_ref"('repair_service', 'service_id');
CREATE TRIGGER "repair_status_history_user_same_business" BEFORE INSERT OR UPDATE OF "business_id", "user_id" ON "repair_status_history"
  FOR EACH ROW EXECUTE FUNCTION "assert_same_business_ref"('app_user', 'user_id');
