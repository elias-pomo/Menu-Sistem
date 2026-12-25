import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { esUuid } from "@/lib/ids";
import { registrarAuditoria } from "@/modulos/auditoria";
import { puede, type Permiso } from "@/modulos/autenticacion/permisos";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { fechaDeNegocio, obtenerNegocio } from "@/modulos/negocio";
import { ESTADOS_POR_EMPEZAR } from "@/modulos/pedidos/estados";
import { estaActiva, FECHA_REPARACION, quedoSinArreglo, REPARACIONES_ACTIVAS, siguientePaso, type EstadoReparacion, type MotivoReparacion } from "./estados";
import type { PresupuestoNuevoDatos } from "./esquemas";
import { guardarPresupuesto, leerItems, responderPresupuesto } from "./presupuesto";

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
    diagnosisFeeCents: r.diagnosisFeeCents,
    quote: r.quoteStatus && r.quotedAt ? { status: r.quoteStatus, items: leerItems(r.quoteItems), note: r.quoteNote, quotedAt: r.quotedAt.toISOString() } : null,
    warrantyUntil: r.warrantyUntil?.toISOString().slice(0, 10) ?? null,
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
  const porEstado = await db.order.groupBy({ by: ["status"], where: { businessId, status: { in: [...ESTADOS_POR_EMPEZAR] } }, _count: { _all: true } });
  return {
    cursor: new Date(ahora.getTime() - 2_000).toISOString(),
    repairs: reparaciones.map(paraPanel),
    /** Para avisar en el Taller si entra un pedido de productos. */
    pedidosPendientes: porEstado.find((g) => g.status === "PENDING")?._count._all ?? 0,
    /** Incluye los confirmados: con confirmación automática un pedido nuevo nunca está pendiente. */
    pedidosPorEmpezar: porEstado.reduce((s, g) => s + g._count._all, 0),
    negocio: { slug: negocio.slug, name: negocio.name, address: negocio.address },
    /** Trabajos con precio, para armar un presupuesto sin escribir todo. */
    trabajos: await db.repairService.findMany({ where: { businessId, isActive: true, archivedAt: null }, orderBy: { position: "asc" }, select: { name: true, priceCents: true } }),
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
  const negocio = to === "DELIVERED" ? await obtenerNegocio(businessId) : null;
  const despues = await db.$transaction(async (tx) => {
    // El estado esperado va en el WHERE: si otro usuario ya lo cambió, no se pisa.
    const { count } = await tx.repair.updateMany({
      where: { id, businessId, status: expectedStatus, ...(!cancelacion && { OR: [{ quoteStatus: null }, { quoteStatus: { not: "PENDING" as const } }] }) },
      data: { status: to, ...(fecha && { [fecha]: ahora }),
        // La garantía queda fija al entregar: si el local cambia los días después, no toca esta.
        ...(negocio && negocio.repairWarrantyDays > 0 && { warrantyUntil: new Date(`${fechaDeNegocio(new Date(ahora.getTime() + negocio.repairWarrantyDays * 86_400_000), negocio.timezone)}T00:00:00Z`) }),
        ...(cancelacion && { cancelReason: cancelacion.reason, cancelNote: cancelacion.note }) },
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
  if (r.quoteStatus === "PENDING") throw new AppError("INVALID_TRANSITION", "Falta que el cliente responda el presupuesto.");
  if (quedoSinArreglo(r)) throw new AppError("INVALID_TRANSITION", "El cliente no aceptó el presupuesto: devolvele el equipo.");
  return cambiar(sesion, r.id, r.status, to);
}

/** Manda el presupuesto, o reemplaza el anterior. El cliente lo ve en el seguimiento. */
export async function enviarPresupuesto(sesion: UsuarioSesion, id: string, datos: PresupuestoNuevoDatos) {
  exigir(sesion, "pedidos.cambiarEstado");
  const r = await buscar(sesion, id);
  await db.$transaction((tx) => guardarPresupuesto(tx, { businessId: sesion.businessId, userId: sesion.userId }, r, datos, new Date()));
  return paraPanel(await buscar(sesion, id));
}

/** Respuesta que el cliente dio por fuera del link (en el mostrador o por teléfono). */
export async function marcarRespuesta(sesion: UsuarioSesion, id: string, datos: { approve: boolean; quotedAt: string }) {
  exigir(sesion, "pedidos.cambiarEstado");
  const r = await buscar(sesion, id);
  await db.$transaction((tx) => responderPresupuesto(tx, sesion.businessId, r.id, datos, sesion.userId));
  return paraPanel(await buscar(sesion, id));
}

export async function cancelarReparacion(sesion: UsuarioSesion, id: string, datos: { expectedStatus: EstadoReparacion; reason: MotivoReparacion; note: string | null }) {
  exigir(sesion, "pedidos.cancelar");
  const r = await buscar(sesion, id);
  if (r.status !== datos.expectedStatus) throw conflicto();
  if (!estaActiva(r.status)) throw new AppError("INVALID_TRANSITION", "Esta reparación ya terminó.");
  return cambiar(sesion, r.id, r.status, "CANCELLED", { reason: datos.reason, note: datos.note });
}
