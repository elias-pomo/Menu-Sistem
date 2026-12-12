-- AlterTable
ALTER TABLE "business" ADD COLUMN     "monthly_fee_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "paid_until" DATE,
ADD COLUMN     "plan_name" VARCHAR(40) NOT NULL DEFAULT 'Básico',
ADD COLUMN     "suspended_at" TIMESTAMPTZ(3),
ADD COLUMN     "suspended_reason" VARCHAR(200);

-- CreateTable
CREATE TABLE "platform_admin" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(254) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "platform_admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_session" (
    "id" CHAR(64) NOT NULL,
    "admin_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_agent" VARCHAR(300),

    CONSTRAINT "platform_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "paid_on" DATE NOT NULL,
    "method" VARCHAR(30) NOT NULL,
    "months" SMALLINT NOT NULL,
    "covers_until" DATE NOT NULL,
    "note" VARCHAR(200),
    "admin_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_audit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "admin_id" UUID,
    "business_id" UUID,
    "action" VARCHAR(60) NOT NULL,
    "entity_type" VARCHAR(40) NOT NULL,
    "entity_id" VARCHAR(64),
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_admin_email_key" ON "platform_admin"("email");

-- CreateIndex
CREATE INDEX "platform_session_admin_id_idx" ON "platform_session"("admin_id");

-- CreateIndex
CREATE INDEX "platform_session_expires_at_idx" ON "platform_session"("expires_at");

-- CreateIndex
CREATE INDEX "subscription_payment_business_id_paid_on_idx" ON "subscription_payment"("business_id", "paid_on" DESC);

-- CreateIndex
CREATE INDEX "platform_audit_created_at_idx" ON "platform_audit"("created_at" DESC);

-- CreateIndex
CREATE INDEX "platform_audit_business_id_created_at_idx" ON "platform_audit"("business_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "platform_session" ADD CONSTRAINT "platform_session_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "platform_admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "platform_admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_audit" ADD CONSTRAINT "platform_audit_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "platform_admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_audit" ADD CONSTRAINT "platform_audit_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Escrito a mano: lo que Prisma no expresa.
ALTER TABLE "platform_admin"
  ADD CONSTRAINT "platform_admin_email_lower" CHECK ("email" = lower("email"));

ALTER TABLE "business"
  ADD CONSTRAINT "business_monthly_fee_nonneg" CHECK ("monthly_fee_cents" >= 0),
  DROP CONSTRAINT "business_slug_reserved",
  ADD CONSTRAINT "business_slug_reserved" CHECK ("slug" NOT IN ('admin', 'api', 'superadmin', 'static', 'public', 'plataforma', 'panel', 'demos'));

ALTER TABLE "subscription_payment"
  ADD CONSTRAINT "subscription_payment_amount_pos" CHECK ("amount_cents" > 0),
  ADD CONSTRAINT "subscription_payment_months" CHECK ("months" BETWEEN 1 AND 24);
