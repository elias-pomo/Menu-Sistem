import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Db, Tx } from "@/lib/bd";
import { esUuid } from "@/lib/ids";
import type { Ubicacion } from "@/lib/ubicacion";
import type { NegocioId } from "@/modulos/negocio/alcance";
import type { LineaCalculada } from "./calculo";
import type { EstadoPedido } from "./estados";
import type { OrigenPedido } from "./origen";

/** Acceso a datos de pedidos. Toda función exige el negocio y lo pone en el WHERE. */

export async function obtenerPedido(cliente: Db | Tx, businessId: NegocioId, orderId: string) {
  if (!esUuid(orderId)) return null;
  return cliente.order.findFirst({
    where: { id: orderId, businessId },
    include: {
      items: { orderBy: { position: "asc" }, include: { options: true } },
      statusHistory: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function listarPedidosActivos(cliente: Db | Tx, businessId: NegocioId) {
  return cliente.order.findMany({
    where: { businessId, status: { notIn: ["DELIVERED", "CANCELLED"] } },
    orderBy: { createdAt: "asc" },
    include: { items: { orderBy: { position: "asc" }, include: { options: true } } },
  });
}

/**
 * Cambia el estado solo si sigue siendo el esperado (control de concurrencia optimista). Devuelve
 * false si otro usuario lo cambió antes.
 */
export async function actualizarEstadoSiCoincide(
  tx: Tx,
  businessId: NegocioId,
  orderId: string,
  esperado: EstadoPedido,
  data: Prisma.OrderUpdateManyMutationInput,
): Promise<boolean> {
  const { count } = await tx.order.updateMany({ where: { id: orderId, businessId, status: esperado }, data });
  return count === 1;
}

export type DatosPedidoNuevo = {
  businessDate: Date;
  publicCode: string;
  publicToken: string;
  clientRequestId: string;
  source?: OrigenPedido;
  status: EstadoPedido;
  fulfillment: "PICKUP" | "DELIVERY";
  customerName: string;
  /** Solo puede faltar en los pedidos que carga el local. */
  customerPhone: string | null;
  address?: { street: string; number?: string | null; neighborhood: string; unit?: string | null; reference?: string | null; location?: Ubicacion | null };
  note: string | null;
  paymentMethod: "CASH" | "TRANSFER";
  cashChangeForCents: number | null;
  lines: LineaCalculada[];
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  couponCode?: string | null;
  couponId?: string | null;
  totalCents: number;
  /** Productos a los que este pedido les descontó stock. */
  conStockDescontado?: ReadonlySet<string>;
  estimatedMinutes?: number | null;
  createdAt?: Date;
  /** Quién lo cargó, si fue el personal. */
  userId?: string | null;
  /** Quién lo cobró, si ya entra cobrado. */
  paidBy?: string | null;
};

/** Inserta un pedido con su copia histórica de ítems y opciones, y la primera fila del historial. */
export async function insertarPedido(tx: Tx, businessId: NegocioId, datos: DatosPedidoNuevo) {
  const creado = datos.createdAt ?? new Date();
  const pedido = await tx.order.create({
    data: {
      businessId,
      businessDate: datos.businessDate,
      publicCode: datos.publicCode,
      publicToken: datos.publicToken,
      clientRequestId: datos.clientRequestId,
      source: datos.source ?? "WEB",
      status: datos.status,
      fulfillment: datos.fulfillment,
      customerName: datos.customerName,
      customerPhone: datos.customerPhone,
      addressStreet: datos.address?.street ?? null,
      // La base lo exige en delivery (CHECK): vacío cuando la dirección va entera en `street`.
      addressNumber: datos.address ? (datos.address.number ?? "") : null,
      addressNeighborhood: datos.address?.neighborhood ?? null,
      addressUnit: datos.address?.unit ?? null,
      addressReference: datos.address?.reference ?? null,
      addressLatitude: datos.address?.location?.lat ?? null,
      addressLongitude: datos.address?.location?.lng ?? null,
      note: datos.note,
      paymentMethod: datos.paymentMethod,
      cashChangeForCents: datos.cashChangeForCents,
      subtotalCents: datos.subtotalCents,
      deliveryFeeCents: datos.deliveryFeeCents,
      discountCents: datos.discountCents ?? 0,
      couponCode: datos.couponCode ?? null,
      couponId: datos.couponId ?? null,
      totalCents: datos.totalCents,
      estimatedMinutes: datos.estimatedMinutes ?? null,
      createdAt: creado,
      ...(datos.status === "CONFIRMED" && { confirmedAt: creado }),
      ...(datos.paidBy && { paidAt: creado, paidBy: datos.paidBy }),
    },
  });

  for (const linea of datos.lines) {
    await tx.orderItem.create({
      data: {
        businessId,
        orderId: pedido.id,
        productId: linea.productId,
        productName: linea.productName,
        categoryName: linea.categoryName,
        unitPriceCents: linea.unitPriceCents,
        optionsTotalCents: linea.optionsTotalCents,
        quantity: linea.quantity,
        saleUnit: linea.saleUnit,
        lineTotalCents: linea.lineTotalCents,
        stockTaken: datos.conStockDescontado?.has(linea.productId) ?? false,
        note: linea.note,
        position: linea.position,
        options: {
          create: linea.options.map((o) => ({
            optionId: o.optionId,
            groupName: o.groupName,
            optionName: o.optionName,
            kind: o.kind,
            priceDeltaCents: o.priceDeltaCents,
          })),
        },
      },
    });
  }

  await tx.orderStatusHistory.create({
    data: { businessId, orderId: pedido.id, fromStatus: null, toStatus: datos.status, userId: datos.userId ?? null, createdAt: creado },
  });
  return pedido;
}
