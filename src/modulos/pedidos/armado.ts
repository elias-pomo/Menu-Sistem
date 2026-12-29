import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/bd";
import { formatearPesos } from "@/lib/dinero";
import { AppError } from "@/lib/errores";
import { generarCodigoCorto, generarTokenPublico } from "@/lib/tokens";
import { cargarProductosParaPedido, descontarStock, invalidarMenu } from "@/modulos/menu";
import { fechaDeNegocio, type NegocioId } from "@/modulos/negocio";
import { calcularPedido, cantidadPorProducto, type ConfiguracionNegocio, type ItemCarrito, type MedioPago, type TipoEntrega } from "./calculo";
import { buscarZona, type ZonaEnvio } from "./envio";
import { insertarPedido, type DatosPedidoNuevo } from "./repositorio";

/**
 * Lo que comparten el pedido del cliente y el que carga el local: el cálculo con datos frescos de la
 * base (nunca de la caché del menú ni de los precios del navegador) y el guardado.
 */

const INTENTOS_CODIGO = 5;

type NegocioDelPedido = ConfiguracionNegocio & { id: NegocioId; slug: string; timezone: string; deliveryZones: readonly ZonaEnvio[] };
type DatosACalcular = {
  fulfillment: TipoEntrega;
  payment: { method: MedioPago };
  address?: { zoneId?: string | null; neighborhood: string } | null;
  items: ItemCarrito[];
};

export async function calcularConDatosFrescos(negocio: NegocioDelPedido, datos: DatosACalcular) {
  const productos = await cargarProductosParaPedido(
    db,
    negocio.id,
    datos.items.map((i) => i.productId),
  );
  // Con envío por zona, el barrio y el costo salen de la lista del local, no de lo que mandó el navegador.
  const zona = datos.address ? buscarZona(negocio.deliveryZones, { zoneId: datos.address.zoneId, neighborhood: datos.address.neighborhood }) : null;
  if (datos.fulfillment === "DELIVERY" && negocio.deliveryEnabled && negocio.deliveryZones.length > 0 && !zona) {
    throw new AppError("VALIDATION_ERROR", "Revisá la dirección.", { fields: { "address.neighborhood": "Elegí tu barrio de la lista." } });
  }
  const calculo = calcularPedido({ fulfillment: datos.fulfillment, paymentMethod: datos.payment.method, items: datos.items }, productos, {
    ...negocio,
    deliveryFeeCents: zona?.feeCents ?? negocio.deliveryFeeCents,
  });
  if (!calculo.ok) {
    switch (calculo.code) {
      case "VALIDATION_ERROR":
        throw new AppError("VALIDATION_ERROR", "Revisá tu pedido.", { fields: calculo.fields });
      case "MENU_CHANGED":
        throw new AppError("MENU_CHANGED", "Algunos productos cambiaron. Revisá tu pedido.", { details: calculo.details });
      case "DELIVERY_DISABLED":
        throw new AppError("DELIVERY_DISABLED", "El local no está haciendo delivery. Podés elegir retiro.");
      case "PAYMENT_METHOD_DISABLED":
        throw new AppError("PAYMENT_METHOD_DISABLED", "Ese medio de pago no está disponible.");
      case "MIN_ORDER_NOT_REACHED":
        throw new AppError("MIN_ORDER_NOT_REACHED", `El pedido mínimo es ${formatearPesos(negocio.minOrderCents)}. Te faltan ${formatearPesos(calculo.missingCents)}.`, {
          details: [{ missingCents: calculo.missingCents }],
        });
    }
  }
  // Solo los productos con stock controlado; el resto no se toca.
  const aDescontar = new Map([...cantidadPorProducto(calculo.lines)].filter(([id]) => (productos.get(id)?.stock ?? null) !== null));
  return { calculo, zona, aDescontar };
}

/** "Pago con": solo en efectivo, y tiene que alcanzar. */
export function validarPagoCon(payment: { method: MedioPago; changeFor?: number | null }, totalCents: number): number | null {
  const pagoCon = payment.method === "CASH" ? (payment.changeFor ?? null) : null;
  if (pagoCon !== null && pagoCon < totalCents) {
    throw new AppError("VALIDATION_ERROR", "Revisá el pago.", { fields: { "payment.changeFor": `Tiene que ser al menos ${formatearPesos(totalCents)}.` } });
  }
  return pagoCon;
}

export async function pedidoPorSolicitud(businessId: NegocioId, clientRequestId: string) {
  return db.order.findUnique({ where: { businessId_clientRequestId: { businessId, clientRequestId } } });
}

type Pedido = NonNullable<Awaited<ReturnType<typeof pedidoPorSolicitud>>>;

/** Descuenta el stock e inserta el pedido en una transacción. Si el mismo envío ya lo creó, devuelve ese. */
export async function guardarPedido(params: {
  negocio: Pick<NegocioDelPedido, "id" | "slug" | "timezone">;
  ahora: Date;
  aDescontar: Map<string, number>;
  datos: Omit<DatosPedidoNuevo, "businessDate" | "publicCode" | "publicToken" | "conStockDescontado" | "createdAt">;
  antes?: (tx: Tx) => Promise<unknown>;
  despues?: (tx: Tx, pedido: Pedido) => Promise<unknown>;
}): Promise<{ pedido: Pedido; repetido: boolean }> {
  const { negocio, ahora, aDescontar, datos } = params;
  const businessDate = new Date(`${fechaDeNegocio(ahora, negocio.timezone)}T00:00:00Z`);
  for (let intento = 1; ; intento++) {
    try {
      const pedido = await db.$transaction(async (tx) => {
        const conStockDescontado = await descontarStock(tx, negocio.id, aDescontar);
        await params.antes?.(tx);
        const creado = await insertarPedido(tx, negocio.id, {
          ...datos,
          businessDate,
          publicCode: generarCodigoCorto(),
          publicToken: generarTokenPublico(),
          conStockDescontado,
          createdAt: ahora,
        });
        await params.despues?.(tx, creado);
        return creado;
      });
      // El menú muestra lo que queda.
      if (aDescontar.size) invalidarMenu(negocio.slug);
      return { pedido, repetido: false };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      // Dos envíos iguales en paralelo: el otro ya lo creó.
      const ganador = await pedidoPorSolicitud(negocio.id, datos.clientRequestId);
      if (ganador) return { pedido: ganador, repetido: true };
      // Código corto repetido en el día: se prueba con otro.
      if (intento >= INTENTOS_CODIGO) throw error;
    }
  }
}
