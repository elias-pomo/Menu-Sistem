import "server-only";
import { db } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { registrarEventos, superaLimite } from "@/lib/limite-uso";
import { FORMATO_TOKEN_PUBLICO } from "@/lib/tokens";
import { usarCupon, validarCuponDelCliente } from "@/modulos/cupones";
import { descuentoDe } from "@/modulos/cupones/calculo";
import { estadoApertura, MENSAJE_SUSPENDIDO, obtenerNegocioPorSlug, type NegocioId } from "@/modulos/negocio";
import { calcularConDatosFrescos, guardarPedido, pedidoPorSolicitud, validarPagoCon } from "./armado";
import { barrioDeEntrega } from "./envio";
import type { PedidoNuevoDatos } from "./esquemas";
import { textoParaCliente } from "./estados";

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

  const { calculo, zona, aDescontar } = await calcularConDatosFrescos(negocio, datos);

  const cupon = datos.couponCode
    ? await validarCuponDelCliente({ businessId, timezone: negocio.timezone, code: datos.couponCode, subtotalCents: calculo.subtotalCents, ahora, customerPhone: telefono, ip: params.ip })
    : null;
  const discountCents = cupon ? descuentoDe(cupon, calculo.subtotalCents) : 0;
  const totalCents = calculo.totalCents - discountCents;

  const cashChangeForCents = validarPagoCon(datos.payment, totalCents);

  const { pedido, repetido } = await guardarPedido({
    negocio,
    ahora,
    aDescontar,
    antes: async (tx) => cupon && usarCupon(tx, businessId, cupon, telefono),
    datos: {
      clientRequestId: datos.clientRequestId,
      status: negocio.autoConfirm ? "CONFIRMED" : "PENDING",
      fulfillment: datos.fulfillment,
      customerName: datos.customer.name,
      customerPhone: telefono,
      address: datos.fulfillment === "DELIVERY" && datos.address ? { ...datos.address, neighborhood: barrioDeEntrega(negocio.deliveryZones, zona, datos.address.neighborhood) } : undefined,
      note: datos.note,
      paymentMethod: datos.payment.method,
      cashChangeForCents,
      lines: calculo.lines,
      subtotalCents: calculo.subtotalCents,
      deliveryFeeCents: calculo.deliveryFeeCents,
      discountCents,
      couponCode: cupon?.code ?? null,
      couponId: cupon?.id ?? null,
      totalCents,
    },
  });
  if (claveIp && !repetido) await registrarEventos([claveIp], ahora);
  return { pedido: resumen(pedido), repetido, businessId };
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
