import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { esUuid } from "@/lib/ids";
import { registrarAuditoria } from "@/modulos/auditoria";
import { puede, type Permiso } from "@/modulos/autenticacion/permisos";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { obtenerNegocio } from "@/modulos/negocio";
import { estaActiva, FECHA_REPARACION, REPARACIONES_ACTIVAS, siguientePaso, type EstadoReparacion, type MotivoReparacion } from "./estados";

/** El Taller en el panel: mismas reglas que los pedidos (cursor, estado esperado e historial). */

const DIAS_TERMINADAS = 7;
const incluir = { items: { orderBy: { position: "asc" as const } }, statusHistory: { orderBy: { createdAt: "asc" as const } } };
type ReparacionCompleta = Prisma.RepairGetPayload<{ include: typeof incluir }>;

function exigir(sesion: UsuarioSesion, permiso: Permiso) {
  if (!puede(sesion.role, permiso)) throw new AppError("FORBIDDEN", "No tenés permiso para hacer esto.");
}

function paraPanel(r: ReparacionCompleta) {
  return {
    id: r.id,
    code: r.publicCode,
    publicToken: r.publicToken,
    status: r.status,
    deviceType: r.deviceType,
    deviceBrand: r.deviceBrand,
    deviceModel: r.deviceModel,
    fault: r.fault,
    details: r.details,
    intake: r.intake,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    address: r.addressStreet ? { street: r.addressStreet, neighborhood: r.addressNeighborhood, reference: r.addressReference } : null,
    items: r.items.map((i) => ({ id: i.id, name: i.name, priceCents: i.priceCents })),
    pickupFeeCents: r.pickupFeeCents,
    totalCents: r.totalCents,
    cancelReason: r.cancelReason,
    cancelNote: r.cancelNote,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    history: r.statusHistory.map((h) => ({ to: h.toStatus, at: h.createdAt.toISOString() })),
  };
}
export type ReparacionPanel = ReturnType<typeof paraPanel>;

/** Sin cursor: las activas y las terminadas de la última semana. Con cursor: solo lo que cambió. */
export async function listarReparaciones(sesion: UsuarioSesion, desde: Date | null, ahora = new Date()) {
  exigir(sesion, "pedidos.ver");
  const { businessId } = sesion;
  const negocio = await obtenerNegocio(businessId);
  if (!negocio) throw noEncontrado();
  const semana = new Date(ahora.getTime() - DIAS_TERMINADAS * 86_400_000);
  const reparaciones = await db.repair.findMany({
    where: desde ? { businessId, updatedAt: { gt: desde } } : { businessId, OR: [{ status: { in: [...REPARACIONES_ACTIVAS] } }, { updatedAt: { gt: semana } }] },
    orderBy: { createdAt: "asc" },
    include: incluir,
    take: 300,
  });
  const pedidosPendientes = await db.order.count({ where: { businessId, status: "PENDING" } });
  return {
    cursor: new Date(ahora.getTime() - 2_000).toISOString(),
    repairs: reparaciones.map(paraPanel),
    /** Para avisar en el Taller si entra un pedido de productos. */
    pedidosPendientes,
    negocio: { slug: negocio.slug, name: negocio.name, address: negocio.address },
  };
}

async function buscar(sesion: UsuarioSesion, id: string) {
  const r = esUuid(id) ? await db.repair.findFirst({ where: { id, businessId: sesion.businessId }, include: incluir }) : null;
  if (!r) throw noEncontrado("No encontramos esta reparación.");
  return r;
}

async function cambiar(sesion: UsuarioSesion, id: string, expectedStatus: EstadoReparacion, to: EstadoReparacion, cancelacion?: { reason: MotivoReparacion; note: string | null }) {
  const { businessId, userId } = sesion;
  const ahora = new Date();
  const fecha = FECHA_REPARACION[to];
  const despues = await db.$transaction(async (tx) => {
    // El estado esperado va en el WHERE: si otro usuario ya lo cambió, no se pisa.
    const { count } = await tx.repair.updateMany({
      where: { id, businessId, status: expectedStatus },
      data: { status: to, ...(fecha && { [fecha]: ahora }), ...(cancelacion && { cancelReason: cancelacion.reason, cancelNote: cancelacion.note }) },
    });
    if (!count) throw new AppError("STATUS_CONFLICT", "Otro usuario ya cambió esta reparación.");
    await tx.repairStatusHistory.create({ data: { businessId, repairId: id, fromStatus: expectedStatus, toStatus: to, userId, reason: cancelacion?.reason ?? null, createdAt: ahora } });
    const r = await tx.repair.findFirstOrThrow({ where: { id, businessId }, include: incluir });
    if (cancelacion) {
      await registrarAuditoria(tx, {
        businessId,
        userId,
        action: "repair.cancelled",
        entityType: "repair",
        entityId: id,
        before: { status: expectedStatus },
        after: { name: r.publicCode, status: to, ...cancelacion },
      });
    }
    return r;
  });
  return paraPanel(despues);
}

const conflicto = () => new AppError("STATUS_CONFLICT", "Otro usuario ya cambió esta reparación.");

/** Pasa la reparación al paso siguiente. */
export async function avanzarReparacion(sesion: UsuarioSesion, id: string, expectedStatus: EstadoReparacion) {
  exigir(sesion, "pedidos.cambiarEstado");
  const r = await buscar(sesion, id);
  if (r.status !== expectedStatus) throw conflicto();
  const to = siguientePaso(r.status);
  if (!to) throw new AppError("INVALID_TRANSITION", "Esta reparación ya terminó.");
  return cambiar(sesion, r.id, r.status, to);
}

export async function cancelarReparacion(sesion: UsuarioSesion, id: string, datos: { expectedStatus: EstadoReparacion; reason: MotivoReparacion; note: string | null }) {
  exigir(sesion, "pedidos.cancelar");
  const r = await buscar(sesion, id);
  if (r.status !== datos.expectedStatus) throw conflicto();
  if (!estaActiva(r.status)) throw new AppError("INVALID_TRANSITION", "Esta reparación ya terminó.");
  return cambiar(sesion, r.id, r.status, "CANCELLED", { reason: datos.reason, note: datos.note });
}
