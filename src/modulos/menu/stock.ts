import "server-only";
import type { Tx } from "@/lib/bd";
import { AppError } from "@/lib/errores";
import type { NegocioId } from "@/modulos/negocio/alcance";
import type { CambioMenu } from "@/modulos/pedidos/calculo";

/**
 * Stock por cantidad (opcional por producto). Se escribe con SQL directo para que la cuenta sea atómica
 * y para no tocar `updated_at`: un pedido que entra no tiene que chocar con quien está editando el producto.
 */

/**
 * Descuenta lo pedido o falla entero: con dos pedidos a la vez por la última unidad, entra uno solo.
 * Devuelve los productos descontados.
 */
export async function descontarStock(tx: Tx, businessId: NegocioId, pedido: ReadonlyMap<string, number>): Promise<Set<string>> {
  const descontados = new Set<string>();
  const faltantes: CambioMenu[] = [];
  // Siempre en el mismo orden, para que dos pedidos en paralelo no se bloqueen entre sí.
  for (const [productId, cantidad] of [...pedido].sort(([a], [b]) => a.localeCompare(b))) {
    const filas = await tx.$executeRaw`UPDATE "product" SET "stock" = "stock" - ${cantidad}
      WHERE "id" = ${productId}::uuid AND "business_id" = ${businessId}::uuid AND "stock" >= ${cantidad}`;
    if (filas) {
      descontados.add(productId);
      continue;
    }
    const { stock } = await tx.product.findFirstOrThrow({ where: { id: productId, businessId }, select: { stock: true } });
    // Recién dejó de controlarse: no hay nada que descontar.
    if (stock === null) continue;
    faltantes.push(stock ? { productId, change: "STOCK", available: stock } : { productId, change: "SOLD_OUT" });
  }
  if (faltantes.length) throw new AppError("MENU_CHANGED", "Algunos productos cambiaron. Revisá tu pedido.", { details: faltantes });
  return descontados;
}

/** Al cancelar, vuelve lo que ese pedido había descontado. */
export async function devolverStock(tx: Tx, businessId: NegocioId, orderId: string) {
  await tx.$executeRaw`UPDATE "product" p SET "stock" = p."stock" + i."cantidad"
    FROM (SELECT "product_id", SUM("quantity")::int AS "cantidad" FROM "order_item"
          WHERE "order_id" = ${orderId}::uuid AND "business_id" = ${businessId}::uuid AND "stock_taken" GROUP BY "product_id") i
    WHERE p."id" = i."product_id" AND p."business_id" = ${businessId}::uuid AND p."stock" IS NOT NULL`;
}
