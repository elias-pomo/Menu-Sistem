import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/bd";
import { formatearPesos } from "@/lib/dinero";
import { AppError, noEncontrado } from "@/lib/errores";
import { registrarEventos, superaLimite } from "@/lib/limite-uso";
import { FORMATO_TOKEN_PUBLICO, generarCodigoCorto, generarTokenPublico } from "@/lib/tokens";
import { usarCupon, validarCuponDelCliente } from "@/modulos/cupones";
import { descuentoDe } from "@/modulos/cupones/calculo";
import { cargarProductosParaPedido, descontarStock, invalidarMenu } from "@/modulos/menu";
import { estadoApertura, fechaDeNegocio, MENSAJE_SUSPENDIDO, obtenerNegocioPorSlug, type NegocioId } from "@/modulos/negocio";
import { calcularPedido, cantidadPorProducto } from "./calculo";
import { buscarZona } from "./envio";
import type { PedidoNuevoDatos } from "./esquemas";
import { textoParaCliente } from "./estados";
import { insertarPedido } from "./repositorio";

/**
 * Creación y seguimiento públicos de pedidos (RF-008 a RF-017). El negocio sale del slug resuelto en
 * el servidor; del navegador solo se toman IDs, cantidades, notas y datos de contacto.
 */

export const LIMITES_PEDIDOS = {
  /** RN-17: un mismo celular, por negocio. */
  porCelularPorHora: 5,
  pendientesPorCelular: 2,
  /** Sección 15: creación de pedidos por IP. */
  porIpPorMinuto: 10,
  /** T4: seguimientos con token inexistente por IP y por minuto (los aciertos no cuentan). */
  fallosSeguimientoPorIpPorMinuto: 30,
};

const INTENTOS_CODIGO = 5;

export type PedidoCreado = {
  code: string;
  token: string;
  status: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  createdAt: string;
};

const resumen = (p: {
  publicCode: string;
  publicToken: string;
  status: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  createdAt: Date;
}): PedidoCreado => ({
  code: p.publicCode,
  token: p.publicToken,
  status: p.status,
  subtotalCents: p.subtotalCents,
  deliveryFeeCents: p.deliveryFeeCents,
  discountCents: p.discountCents,
  totalCents: p.totalCents,
  createdAt: p.createdAt.toISOString(),
});

async function pedidoPorSolicitud(businessId: NegocioId, clientRequestId: string) {
  return db.order.findUnique({ where: { businessId_clientRequestId: { businessId, clientRequestId } } });
}

/**
 * Crear un pedido. Con dos envíos iguales a la vez, el segundo puede encontrar que el primero se llevó la
 * última unidad o el último uso del cupón: no es un error, el pedido ya está hecho.
 */
export async function crearPedido(params: Parameters<typeof intentarCrear>[0]) {
  try {
    return await intentarCrear(params);
  } catch (error) {
    if (!(error instanceof AppError) || (error.code !== "MENU_CHANGED" && error.code !== "COUPON_INVALID")) throw error;
    const negocio = await obtenerNegocioPorSlug(params.slug);
    const hecho = negocio && (await pedidoPorSolicitud(negocio.id, params.datos.clientRequestId));
    if (!hecho) throw error;
    return { pedido: resumen(hecho), repetido: true, businessId: negocio.id };
  }
}

async function intentarCrear(params: {
  slug: string;
  datos: PedidoNuevoDatos;
  ip: string | null;
  ahora?: Date;
}): Promise<{ pedido: PedidoCreado; repetido: boolean; businessId: NegocioId }> {
  const ahora = params.ahora ?? new Date();
  const { datos } = params;
  const negocio = await obtenerNegocioPorSlug(params.slug);
  if (!negocio) throw noEncontrado("No encontramos este negocio.");
  const businessId = negocio.id;

  // RF-014: el mismo envío (doble toque, reintento) devuelve el mismo pedido.
  const anterior = await pedidoPorSolicitud(businessId, datos.clientRequestId);
  if (anterior) return { pedido: resumen(anterior), repetido: true, businessId };

  if (negocio.suspendedAt) throw new AppError("NOT_ACCEPTING_ORDERS", MENSAJE_SUSPENDIDO);
  if (!estadoApertura(negocio, negocio.openingHours, ahora).abierto) {
    throw new AppError("NOT_ACCEPTING_ORDERS", negocio.acceptingOrders ? "El local está cerrado en este horario." : (negocio.pauseMessage ?? "El local pausó los pedidos por un rato."));
  }

  // Límites de uso: por IP (bots) y por celular (RN-17).
  const claveIp = params.ip ? `pedido-ip:${params.ip}` : null;
  if (claveIp && (await superaLimite([{ key: claveIp, limit: LIMITES_PEDIDOS.porIpPorMinuto, windowMin: 1 }], ahora))) {
    throw new AppError("RATE_LIMITED", "Demasiados pedidos seguidos. Esperá un minuto y probá de nuevo.");
  }
  const telefono = datos.customer.phone;
  const [ultimaHora, pendientes] = await Promise.all([
    db.order.count({ where: { businessId, customerPhone: telefono, createdAt: { gt: new Date(ahora.getTime() - 3_600_000) } } }),
    db.order.count({ where: { businessId, customerPhone: telefono, status: "PENDING" } }),
  ]);
  if (ultimaHora >= LIMITES_PEDIDOS.porCelularPorHora) {
    throw new AppError("RATE_LIMITED", "Hiciste muchos pedidos en la última hora. Si necesitás algo más, escribile al local.");
  }
  if (pendientes >= LIMITES_PEDIDOS.pendientesPorCelular) {
    throw new AppError("RATE_LIMITED", "Ya tenés pedidos esperando que el local los confirme. Esperá a que respondan.");
  }

  // Cálculo con datos frescos de la base (nunca de la caché del menú).
  const productos = await cargarProductosParaPedido(
    db,
    businessId,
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

  const cupon = datos.couponCode
    ? await validarCuponDelCliente({ businessId, timezone: negocio.timezone, code: datos.couponCode, subtotalCents: calculo.subtotalCents, ahora, customerPhone: telefono, ip: params.ip })
    : null;
  const discountCents = cupon ? descuentoDe(cupon, calculo.subtotalCents) : 0;
  const totalCents = calculo.totalCents - discountCents;

  const efectivo = datos.payment.method === "CASH";
  const pagoCon = efectivo ? (datos.payment.changeFor ?? null) : null;
  if (pagoCon !== null && pagoCon < totalCents) {
    throw new AppError("VALIDATION_ERROR", "Revisá el pago.", { fields: { "payment.changeFor": `Tiene que ser al menos ${formatearPesos(totalCents)}.` } });
  }

  const businessDate = new Date(`${fechaDeNegocio(ahora, negocio.timezone)}T00:00:00Z`);
  const status = negocio.autoConfirm ? "CONFIRMED" : "PENDING";

  // Solo los productos con stock controlado; el resto no se toca.
  const aDescontar = new Map([...cantidadPorProducto(calculo.lines)].filter(([id]) => (productos.get(id)?.stock ?? null) !== null));

  for (let intento = 1; ; intento++) {
    try {
      const pedido = await db.$transaction(async (tx) => {
        const conStockDescontado = await descontarStock(tx, businessId, aDescontar);
        if (cupon) await usarCupon(tx, businessId, cupon, telefono);
        return insertarPedido(tx, businessId, {
          businessDate,
          publicCode: generarCodigoCorto(),
          publicToken: generarTokenPublico(),
          clientRequestId: datos.clientRequestId,
          status,
          fulfillment: datos.fulfillment,
          customerName: datos.customer.name,
          customerPhone: telefono,
          address: datos.fulfillment === "DELIVERY" && datos.address ? { ...datos.address, neighborhood: zona?.name ?? datos.address.neighborhood } : undefined,
          note: datos.note,
          paymentMethod: datos.payment.method,
          cashChangeForCents: pagoCon,
          lines: calculo.lines,
          subtotalCents: calculo.subtotalCents,
          deliveryFeeCents: calculo.deliveryFeeCents,
          discountCents,
          couponCode: cupon?.code ?? null,
          couponId: cupon?.id ?? null,
          totalCents,
          conStockDescontado,
          createdAt: ahora,
        });
      });
      // El menú muestra lo que queda.
      if (aDescontar.size) invalidarMenu(params.slug);
      if (claveIp) await registrarEventos([claveIp], ahora);
      return { pedido: resumen(pedido), repetido: false, businessId };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      // Dos envíos iguales en paralelo: el otro ya lo creó.
      const ganador = await pedidoPorSolicitud(businessId, datos.clientRequestId);
      if (ganador) return { pedido: resumen(ganador), repetido: true, businessId };
      // Código corto repetido en el día: se prueba con otro.
      if (intento >= INTENTOS_CODIGO) throw error;
    }
  }
}

/**
 * Seguimiento público con el token (RF-017). Sin teléfono ni dirección: solo el barrio si es
 * delivery. Un token inexistente, de otro negocio o mal escrito da el mismo 404 (null).
 *
 * T4 (enumerar tokens): solo se cuentan los fallos, así el refresco cada 15 s de un pedido real no
 * suma consultas. Pasado el tope por IP, los fallos responden 429.
 */
export async function obtenerSeguimiento(slug: string, token: string, ip: string | null, ahora = new Date()) {
  const seguimiento = await buscarSeguimiento(slug, token);
  if (seguimiento || !ip) return seguimiento;
  const clave = `seguimiento-ip:${ip}`;
  await registrarEventos([clave], ahora);
  if (await superaLimite([{ key: clave, limit: LIMITES_PEDIDOS.fallosSeguimientoPorIpPorMinuto + 1, windowMin: 1 }], ahora)) {
    throw new AppError("RATE_LIMITED", "Demasiadas consultas seguidas. Esperá un minuto y probá de nuevo.");
  }
  return null;
}

async function buscarSeguimiento(slug: string, token: string) {
  if (!FORMATO_TOKEN_PUBLICO.test(token)) return null;
  const pedido = await db.order.findUnique({
    where: { publicToken: token },
    include: {
      business: { select: { slug: true, name: true, whatsappE164: true, whatsappOrders: true, address: true, transferAlias: true, transferHolder: true } },
      items: { orderBy: { position: "asc" }, include: { options: true } },
    },
  });
  if (!pedido || pedido.business.slug !== slug) return null;
  return {
    code: pedido.publicCode,
    status: pedido.status,
    mensaje: textoParaCliente(pedido.status, pedido.fulfillment, pedido.estimatedMinutes),
    fulfillment: pedido.fulfillment,
    barrio: pedido.fulfillment === "DELIVERY" ? pedido.addressNeighborhood : null,
    estimatedMinutes: pedido.estimatedMinutes,
    paymentMethod: pedido.paymentMethod,
    items: pedido.items.map((i) => ({
      name: i.productName,
      quantity: i.quantity,
      saleUnit: i.saleUnit,
      detalle: i.options.map((o) => o.optionName).join(" · "),
      note: i.note,
      lineTotalCents: i.lineTotalCents,
    })),
    subtotalCents: pedido.subtotalCents,
    deliveryFeeCents: pedido.deliveryFeeCents,
    discountCents: pedido.discountCents,
    couponCode: pedido.couponCode,
    totalCents: pedido.totalCents,
    createdAt: pedido.createdAt.toISOString(),
    confirmedAt: pedido.confirmedAt?.toISOString() ?? null,
    negocio: {
      name: pedido.business.name,
      whatsappE164: pedido.business.whatsappE164,
      pedidosPorWhatsapp: pedido.business.whatsappOrders && !!pedido.business.whatsappE164,
      address: pedido.business.address,
      // El alias se muestra solo si el cliente eligió transferencia.
      transferencia: pedido.paymentMethod === "TRANSFER" ? { alias: pedido.business.transferAlias, titular: pedido.business.transferHolder } : null,
    },
  };
}

export type Seguimiento = NonNullable<Awaited<ReturnType<typeof buscarSeguimiento>>>;
