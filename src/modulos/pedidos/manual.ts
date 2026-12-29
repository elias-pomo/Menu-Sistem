import "server-only";
import { db } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { registrarAuditoria } from "@/modulos/auditoria";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { puede } from "@/modulos/autenticacion/permisos";
import { MENSAJE_SUSPENDIDO, obtenerNegocio } from "@/modulos/negocio";
import { calcularConDatosFrescos, guardarPedido, pedidoPorSolicitud, validarPagoCon } from "./armado";
import { barrioDeEntrega } from "./envio";
import type { PedidoManualDatos } from "./esquemas";
import { CLIENTE_SIN_NOMBRE } from "./origen";
import { obtenerPedidoPanel } from "./panel";

/**
 * Pedido que carga el personal para quien pidió por WhatsApp, por teléfono o en el mostrador. Entra
 * confirmado, porque ya lo aceptó una persona. No pide horario, pausa, mínimo ni límites por celular:
 * eso lo decide quien atiende. El total y el stock se calculan igual que en un pedido del menú.
 */
export async function crearPedidoManual(sesion: UsuarioSesion, datos: PedidoManualDatos, ahora = new Date()) {
  if (!puede(sesion.role, "pedidos.crear")) throw new AppError("FORBIDDEN", "No tenés permiso para hacer esto.");
  const { businessId } = sesion;

  const anterior = await pedidoPorSolicitud(businessId, datos.clientRequestId);
  if (anterior) return { pedido: await obtenerPedidoPanel(sesion, anterior.id), repetido: true };

  const negocio = await obtenerNegocio(businessId);
  if (!negocio) throw noEncontrado();
  if (negocio.suspendedAt) throw new AppError("NOT_ACCEPTING_ORDERS", MENSAJE_SUSPENDIDO);

  const deliveryZones = await db.deliveryZone.findMany({ where: { businessId }, orderBy: { position: "asc" }, select: { id: true, name: true, feeCents: true } });
  const { calculo, zona, aDescontar } = await calcularConDatosFrescos({ ...negocio, id: businessId, minOrderCents: 0, deliveryZones }, datos);
  const cashChangeForCents = validarPagoCon(datos.payment, calculo.totalCents);

  const { pedido, repetido } = await guardarPedido({
    negocio: { id: businessId, slug: negocio.slug, timezone: negocio.timezone },
    ahora,
    aDescontar,
    datos: {
      clientRequestId: datos.clientRequestId,
      source: datos.source,
      status: "CONFIRMED",
      fulfillment: datos.fulfillment,
      customerName: datos.customer.name ?? CLIENTE_SIN_NOMBRE[datos.source],
      customerPhone: datos.customer.phone,
      address: datos.fulfillment === "DELIVERY" && datos.address ? { ...datos.address, neighborhood: barrioDeEntrega(deliveryZones, zona, datos.address.neighborhood) } : undefined,
      note: datos.note,
      paymentMethod: datos.payment.method,
      cashChangeForCents,
      paidBy: datos.paid ? sesion.userId : null,
      lines: calculo.lines,
      subtotalCents: calculo.subtotalCents,
      deliveryFeeCents: calculo.deliveryFeeCents,
      totalCents: calculo.totalCents,
      estimatedMinutes: datos.estimatedMinutes ?? null,
      userId: sesion.userId,
    },
    despues: (tx, creado) =>
      registrarAuditoria(tx, {
        businessId,
        userId: sesion.userId,
        action: "order.created_by_staff",
        entityType: "order",
        entityId: creado.id,
        after: { source: datos.source, totalCents: calculo.totalCents, paid: datos.paid },
      }),
  });
  return { pedido: await obtenerPedidoPanel(sesion, pedido.id), repetido };
}
