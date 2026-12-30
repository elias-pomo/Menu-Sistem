-- Punto del local en el mapa: con él, el cliente puede marcar su casa al pedir un envío.
ALTER TABLE "business" ADD COLUMN "latitude" DOUBLE PRECISION, ADD COLUMN "longitude" DOUBLE PRECISION;
ALTER TABLE "business" ADD CONSTRAINT "business_location_valid" CHECK (
  ("latitude" IS NULL) = ("longitude" IS NULL) AND ("latitude" IS NULL OR ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180)));

-- Casa que marcó el cliente. Es un dato personal: no sale en el seguimiento y no puede quedar en un pedido anonimizado.
ALTER TABLE "customer_order" ADD COLUMN "address_latitude" DOUBLE PRECISION, ADD COLUMN "address_longitude" DOUBLE PRECISION;
ALTER TABLE "customer_order" ADD CONSTRAINT "customer_order_location_valid" CHECK (
  ("address_latitude" IS NULL) = ("address_longitude" IS NULL)
  AND ("address_latitude" IS NULL OR ("address_latitude" BETWEEN -90 AND 90 AND "address_longitude" BETWEEN -180 AND 180
    AND "fulfillment" = 'DELIVERY' AND "anonymized_at" IS NULL)));
