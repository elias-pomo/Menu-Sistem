import "server-only";
import type { Db, Tx } from "@/lib/bd";
import { limpiarParaAuditoria } from "@/modulos/auditoria";

/** Registro de todo lo que se hace desde la plataforma, en la misma transacción que el cambio. */
export async function registrarEnPlataforma(
  cliente: Db | Tx,
  accion: { adminId: string | null; businessId?: string | null; action: string; entityType: string; entityId?: string | null; before?: unknown; after?: unknown },
) {
  await cliente.platformAudit.create({
    data: {
      adminId: accion.adminId,
      businessId: accion.businessId ?? null,
      action: accion.action,
      entityType: accion.entityType,
      entityId: accion.entityId ?? null,
      before: limpiarParaAuditoria(accion.before),
      after: limpiarParaAuditoria(accion.after),
    },
  });
}
