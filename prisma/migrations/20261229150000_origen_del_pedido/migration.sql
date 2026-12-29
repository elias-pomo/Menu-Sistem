-- Pedidos que carga el local desde su panel (WhatsApp, teléfono o mostrador).
CREATE TYPE "OrderSource" AS ENUM ('WEB', 'WHATSAPP', 'PHONE', 'COUNTER');
ALTER TABLE "customer_order" ADD COLUMN "source" "OrderSource" NOT NULL DEFAULT 'WEB';

-- El celular es obligatorio solo si pide el cliente desde el menú: en el mostrador puede no haber.
ALTER TABLE "customer_order" DROP CONSTRAINT "customer_order_customer_required";
ALTER TABLE "customer_order" ADD CONSTRAINT "customer_order_customer_required" CHECK (
  "anonymized_at" IS NOT NULL OR ("customer_name" IS NOT NULL AND ("customer_phone" IS NOT NULL OR "source" <> 'WEB')));
