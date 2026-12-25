import "server-only";
import { Prisma, type Repair } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/bd";
import { sumarCentavos } from "@/lib/dinero";
import { AppError, noEncontrado } from "@/lib/errores";
import { registrarAuditoria } from "@/modulos/auditoria";
import type { NegocioId } from "@/modulos/negocio";
import { NOMBRE_DIAGNOSTICO, puedePresupuestarse, type EstadoReparacion, type ItemPresupuesto } from "./estados";

/**
 * Presupuesto de una reparación: el local lo manda con el equipo en la mano y el cliente lo acepta o lo
 * rechaza desde el seguimiento (o el personal lo marca por él). Hasta que responde, la reparación no avanza.
 */

/** Los renglones guardados en `quote_items`. Los escribe solo `enviarPresupuesto`, ya validados. */
export const leerItems = (json: Prisma.JsonValue): ItemPresupuesto[] => (Array.isArray(json) ? (json as unknown as ItemPresupuesto[]) : []);

const cambio = () => new AppError("STATUS_CONFLICT", "El presupuesto cambió. Revisalo de nuevo.");

export async function guardarPresupuesto(
  tx: Tx,
  quien: { businessId: NegocioId; userId: string },
  r: Pick<Repair, "id" | "publicCode">,
  datos: { expectedStatus: EstadoReparacion; items: ItemPresupuesto[]; note: string | null },
  ahora: Date,
) {
  if (!puedePresupuestarse(datos.expectedStatus)) throw new AppError("INVALID_TRANSITION", "El presupuesto se manda con el equipo en el local y antes de terminar.");
  const { count } = await tx.repair.updateMany({
    where: { id: r.id, businessId: quien.businessId, status: datos.expectedStatus },
    data: { quoteStatus: "PENDING", quoteItems: datos.items, quoteNote: datos.note, quotedAt: ahora, quoteAnsweredAt: null },
  });
  if (!count) throw new AppError("STATUS_CONFLICT", "Otro usuario ya cambió esta reparación.");
  await registrarAuditoria(tx, {
    ...quien,
    action: "repair.quoted",
    entityType: "repair",
    entityId: r.id,
    after: { name: r.publicCode, totalCents: sumarCentavos(datos.items.map((i) => i.priceCents)) },
  });
}

/**
 * Aceptar reemplaza los trabajos y el total, y el diagnóstico no se cobra. Rechazar deja la reparación
 * como estaba; si nunca tuvo trabajos, queda el costo del diagnóstico. `quotedAt` identifica el
 * presupuesto que se vio: si el local mandó otro, no se responde el nuevo por error.
 */
export async function responderPresupuesto(
  tx: Tx,
  businessId: NegocioId,
  repairId: string,
  datos: { approve: boolean; quotedAt: string },
  userId: string | null,
  ahora = new Date(),
): Promise<{ cambio: boolean }> {
  const r = await tx.repair.findFirst({ where: { id: repairId, businessId }, include: { items: { select: { id: true } } } });
  if (!r) throw noEncontrado("No encontramos esta reparación.");
  if (!r.quoteStatus || r.quotedAt?.getTime() !== new Date(datos.quotedAt).getTime()) throw cambio();
  const quoteStatus = datos.approve ? "APPROVED" : "REJECTED";
  // El mismo toque repetido no es un error.
  if (r.quoteStatus === quoteStatus) return { cambio: false };
  if (r.quoteStatus !== "PENDING") throw new AppError("STATUS_CONFLICT", "Este presupuesto ya tiene respuesta.");
  if (!puedePresupuestarse(r.status)) throw new AppError("INVALID_TRANSITION", "Esta reparación ya terminó.");

  const items: ItemPresupuesto[] | null = datos.approve
    ? leerItems(r.quoteItems)
    : r.items.length === 0 && r.diagnosisFeeCents > 0
      ? [{ name: NOMBRE_DIAGNOSTICO, priceCents: r.diagnosisFeeCents }]
      : null;
  const subtotalCents = items ? sumarCentavos(items.map((i) => i.priceCents)) : r.subtotalCents;
  const { count } = await tx.repair.updateMany({
    where: { id: repairId, businessId, status: r.status, quoteStatus: "PENDING", quotedAt: r.quotedAt },
    data: { quoteStatus, quoteAnsweredAt: ahora, subtotalCents, totalCents: subtotalCents + r.pickupFeeCents },
  });
  if (!count) throw cambio();
  if (items) {
    await tx.repairItem.deleteMany({ where: { businessId, repairId } });
    await tx.repairItem.createMany({ data: items.map((i, position) => ({ businessId, repairId, name: i.name, priceCents: i.priceCents, position })) });
  }
  await registrarAuditoria(tx, {
    businessId,
    userId,
    action: datos.approve ? "repair.quote_approved" : "repair.quote_rejected",
    entityType: "repair",
    entityId: repairId,
    after: { name: r.publicCode },
  });
  return { cambio: true };
}

/** Respuesta del cliente con el link de seguimiento. El token es el permiso. */
export async function responderPresupuestoDelCliente(slug: string, token: string, datos: { approve: boolean; quotedAt: string }) {
  const r = await db.repair.findUnique({ where: { publicToken: token }, select: { id: true, businessId: true, publicCode: true, deviceBrand: true, deviceModel: true, business: { select: { slug: true } } } });
  if (!r || r.business.slug !== slug) throw noEncontrado("No encontramos esta reparación.");
  const businessId = r.businessId as NegocioId;
  const resultado = await db.$transaction((tx) => responderPresupuesto(tx, businessId, r.id, datos, null));
  return { ...resultado, businessId, code: r.publicCode, deviceBrand: r.deviceBrand, deviceModel: r.deviceModel };
}
