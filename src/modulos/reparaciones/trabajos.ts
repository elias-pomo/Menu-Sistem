import "server-only";
import { revalidateTag } from "next/cache";
import type { z } from "zod";
import { db, type Tx } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { esUuid } from "@/lib/ids";
import { registrarAuditoria } from "@/modulos/auditoria";
import { puede, type Permiso } from "@/modulos/autenticacion/permisos";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { etiquetaMenu } from "@/modulos/menu";
import type { TrabajoCambios, TrabajoNuevo } from "./esquemas";

/** Lista de trabajos con precio. Sale en el menú público: todo cambio invalida su caché. */

function exigir(sesion: UsuarioSesion, permiso: Permiso) {
  if (!puede(sesion.role, permiso)) throw new AppError("FORBIDDEN", "No tenés permiso para hacer esto.");
}

const seleccion = { id: true, name: true, description: true, priceCents: true, isActive: true };

export async function listarTrabajos(sesion: UsuarioSesion) {
  exigir(sesion, "pedidos.ver");
  return db.repairService.findMany({ where: { businessId: sesion.businessId, archivedAt: null }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: seleccion });
}
export type TrabajoPanel = Awaited<ReturnType<typeof listarTrabajos>>[number];

async function guardar<T>(sesion: UsuarioSesion, cambio: (tx: Tx) => Promise<T>) {
  exigir(sesion, "menu.precios");
  const { resultado, slug } = await db.$transaction(async (tx) => {
    const resultado = await cambio(tx);
    const { slug } = await tx.business.findUniqueOrThrow({ where: { id: sesion.businessId }, select: { slug: true } });
    return { resultado, slug };
  });
  revalidateTag(etiquetaMenu(slug), { expire: 0 });
  return resultado;
}

const auditar = (tx: Tx, sesion: UsuarioSesion, action: string, entityId: string, before: unknown, after: unknown) =>
  registrarAuditoria(tx, { businessId: sesion.businessId, userId: sesion.userId, action, entityType: "repair_service", entityId, before, after });

export function crearTrabajo(sesion: UsuarioSesion, datos: z.infer<typeof TrabajoNuevo>) {
  const { businessId } = sesion;
  return guardar(sesion, async (tx) => {
    const ultimo = await tx.repairService.aggregate({ where: { businessId }, _max: { position: true } });
    const trabajo = await tx.repairService.create({ data: { businessId, ...datos, position: (ultimo._max.position ?? -1) + 1 }, select: seleccion });
    await auditar(tx, sesion, "repair_service.created", trabajo.id, null, trabajo);
    return trabajo;
  });
}

export function editarTrabajo(sesion: UsuarioSesion, id: string, datos: z.infer<typeof TrabajoCambios>) {
  return guardar(sesion, async (tx) => {
    const antes = await vigente(tx, sesion, id);
    const despues = await tx.repairService.update({ where: { id: antes.id }, data: { ...datos, ...(datos.description === "" && { description: null }) }, select: seleccion });
    await auditar(tx, sesion, "repair_service.updated", id, antes, despues);
    return despues;
  });
}

export function archivarTrabajo(sesion: UsuarioSesion, id: string) {
  return guardar(sesion, async (tx) => {
    const antes = await vigente(tx, sesion, id);
    await tx.repairService.update({ where: { id: antes.id }, data: { archivedAt: new Date() } });
    await auditar(tx, sesion, "repair_service.archived", id, antes, null);
  });
}

async function vigente(tx: Tx, sesion: UsuarioSesion, id: string) {
  const t = esUuid(id) ? await tx.repairService.findFirst({ where: { id, businessId: sesion.businessId, archivedAt: null }, select: seleccion }) : null;
  if (!t) throw noEncontrado("No encontramos este trabajo.");
  return t;
}
