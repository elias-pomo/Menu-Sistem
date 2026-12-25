import "server-only";
import { db, type Db, type Tx } from "@/lib/bd";
import { formatearPesos } from "@/lib/dinero";
import { AppError, noEncontrado } from "@/lib/errores";
import { esUuid } from "@/lib/ids";
import { registrarEventos, superaLimite } from "@/lib/limite-uso";
import { registrarAuditoria } from "@/modulos/auditoria";
import { puede } from "@/modulos/autenticacion/permisos";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { invalidarMenu } from "@/modulos/menu";
import { fechaDeNegocio, obtenerNegocioPorSlug, type NegocioId } from "@/modulos/negocio";
import type { CuponAplicable } from "./calculo";
import type { CuponNuevoDatos } from "./esquemas";

/**
 * Cupones de descuento. El local los crea y los apaga desde Ajustes; el cliente escribe el código al
 * confirmar. El descuento sale de los productos, nunca del envío, y lo calcula siempre el servidor.
 */

const FALLOS_POR_IP_POR_MINUTO = 15;

function exigir(sesion: UsuarioSesion) {
  if (!puede(sesion.role, "cupones.gestionar")) throw new AppError("FORBIDDEN", "No tenés permiso para hacer esto.");
}

const invalido = (mensaje: string) => new AppError("COUPON_INVALID", mensaje, { fields: { couponCode: mensaje } });

const fecha = (iso: string) => new Date(`${iso}T00:00:00Z`);

const seleccion = { id: true, code: true, kind: true, value: true, minOrderCents: true, maxUses: true, usedCount: true, oncePerCustomer: true, expiresOn: true, isActive: true };

type FilaCupon = NonNullable<Awaited<ReturnType<typeof db.coupon.findFirst<{ select: typeof seleccion }>>>>;
const paraPanel = (c: FilaCupon) => ({ ...c, expiresOn: c.expiresOn?.toISOString().slice(0, 10) ?? null });
export type CuponPanel = ReturnType<typeof paraPanel>;

export async function listarCupones(sesion: UsuarioSesion): Promise<CuponPanel[]> {
  exigir(sesion);
  const cupones = await db.coupon.findMany({ where: { businessId: sesion.businessId, archivedAt: null }, orderBy: { createdAt: "desc" }, select: seleccion });
  return cupones.map(paraPanel);
}

/** Guarda e invalida el menú: el campo "cupón" aparece solo si el local tiene alguno activo. */
async function guardar<T>(sesion: UsuarioSesion, cambio: (tx: Tx) => Promise<T>): Promise<T> {
  exigir(sesion);
  const { resultado, slug } = await db.$transaction(async (tx) => {
    const resultado = await cambio(tx);
    const { slug } = await tx.business.findUniqueOrThrow({ where: { id: sesion.businessId }, select: { slug: true } });
    return { resultado, slug };
  });
  invalidarMenu(slug);
  return resultado;
}

const auditar = (tx: Tx, sesion: UsuarioSesion, action: string, entityId: string, before: unknown, after: unknown) =>
  registrarAuditoria(tx, { businessId: sesion.businessId, userId: sesion.userId, action, entityType: "coupon", entityId, before, after });

export function crearCupon(sesion: UsuarioSesion, datos: CuponNuevoDatos) {
  const { businessId } = sesion;
  return guardar(sesion, async (tx) => {
    if (await tx.coupon.findFirst({ where: { businessId, code: datos.code, archivedAt: null }, select: { id: true } })) {
      throw new AppError("VALIDATION_ERROR", "Revisá los datos.", { fields: { code: "Ya tenés un cupón con ese código." } });
    }
    const cupon = await tx.coupon.create({ data: { ...datos, businessId, expiresOn: datos.expiresOn ? fecha(datos.expiresOn) : null }, select: seleccion });
    await auditar(tx, sesion, "coupon.created", cupon.id, null, { ...paraPanel(cupon), name: cupon.code });
    return paraPanel(cupon);
  });
}

async function vigente(tx: Tx, sesion: UsuarioSesion, id: string) {
  const cupon = esUuid(id) ? await tx.coupon.findFirst({ where: { id, businessId: sesion.businessId, archivedAt: null }, select: seleccion }) : null;
  if (!cupon) throw noEncontrado("No encontramos este cupón.");
  return cupon;
}

export function activarCupon(sesion: UsuarioSesion, id: string, isActive: boolean) {
  return guardar(sesion, async (tx) => {
    const antes = await vigente(tx, sesion, id);
    const despues = await tx.coupon.update({ where: { id: antes.id }, data: { isActive }, select: seleccion });
    await auditar(tx, sesion, isActive ? "coupon.activated" : "coupon.deactivated", id, { isActive: antes.isActive }, { isActive, name: antes.code });
    return paraPanel(despues);
  });
}

/** Archivado deja libre el código; los pedidos que lo usaron conservan su copia. */
export function archivarCupon(sesion: UsuarioSesion, id: string) {
  return guardar(sesion, async (tx) => {
    const cupon = await vigente(tx, sesion, id);
    await tx.coupon.update({ where: { id: cupon.id }, data: { archivedAt: new Date(), isActive: false } });
    await auditar(tx, sesion, "coupon.archived", id, { name: cupon.code }, null);
  });
}

const yaLoUso = async (cliente: Db | Tx, businessId: NegocioId, couponId: string, customerPhone: string) =>
  (await cliente.order.count({ where: { businessId, couponId, customerPhone, status: { not: "CANCELLED" } } })) > 0;
const UNO_POR_PERSONA = "Ya usaste ese cupón: es uno por persona.";

type Contexto = { businessId: NegocioId; timezone: string; code: string; subtotalCents: number; ahora: Date; customerPhone?: string };

/** El cupón si se puede usar en este pedido; si no, COUPON_INVALID con el porqué. */
export async function validarCupon(cliente: Db | Tx, { businessId, timezone, code, subtotalCents, ahora, customerPhone }: Contexto) {
  const c = await cliente.coupon.findFirst({ where: { businessId, code, archivedAt: null }, select: seleccion });
  // Apagado se ve igual que inexistente.
  if (!c?.isActive) throw invalido("Ese cupón no existe o ya no está disponible.");
  if (c.expiresOn && c.expiresOn < fecha(fechaDeNegocio(ahora, timezone))) throw invalido("Ese cupón ya venció.");
  if (c.maxUses !== null && c.usedCount >= c.maxUses) throw invalido("Ese cupón ya se usó todas las veces que se podía.");
  if (subtotalCents < c.minOrderCents) throw invalido(`Ese cupón es para pedidos desde ${formatearPesos(c.minOrderCents)}, sin contar el envío.`);
  if (c.oncePerCustomer && customerPhone && (await yaLoUso(cliente, businessId, c.id, customerPhone))) throw invalido(UNO_POR_PERSONA);
  return c;
}

/** Suma un uso sin pasarse del tope aunque lleguen dos pedidos a la vez. */
export async function usarCupon(tx: Tx, businessId: NegocioId, cupon: { id: string; oncePerCustomer: boolean }, customerPhone: string) {
  const usados = await tx.$executeRaw`UPDATE "coupon" SET "used_count" = "used_count" + 1
    WHERE "id" = ${cupon.id}::uuid AND "business_id" = ${businessId}::uuid AND "is_active" AND "archived_at" IS NULL
      AND ("max_uses" IS NULL OR "used_count" < "max_uses")`;
  if (!usados) throw invalido("Ese cupón ya se usó todas las veces que se podía.");
  // La fila del cupón ya está bloqueada: un segundo pedido de la misma persona espera y acá lo ve.
  if (cupon.oncePerCustomer && (await yaLoUso(tx, businessId, cupon.id, customerPhone))) throw invalido(UNO_POR_PERSONA);
}

export async function devolverUso(tx: Tx, businessId: NegocioId, couponId: string) {
  await tx.$executeRaw`UPDATE "coupon" SET "used_count" = GREATEST("used_count" - 1, 0) WHERE "id" = ${couponId}::uuid AND "business_id" = ${businessId}::uuid`;
}

/** Con lo que escribió el cliente. Solo cuentan los fallos, para que no se puedan adivinar códigos. */
export async function validarCuponDelCliente({ ip, ...contexto }: Contexto & { ip: string | null }) {
  const claveIp = ip ? `cupon-ip:${ip}` : null;
  if (claveIp && (await superaLimite([{ key: claveIp, limit: FALLOS_POR_IP_POR_MINUTO, windowMin: 1 }], contexto.ahora))) {
    throw new AppError("RATE_LIMITED", "Probaste muchos cupones seguidos. Esperá un minuto.");
  }
  try {
    return await validarCupon(db, contexto);
  } catch (error) {
    if (claveIp && error instanceof AppError) await registrarEventos([claveIp], contexto.ahora);
    throw error;
  }
}

/** Probar un código antes de confirmar. */
export async function consultarCupon(params: { slug: string; code: string; subtotalCents: number; ip: string | null; ahora?: Date }): Promise<CuponAplicable> {
  const negocio = await obtenerNegocioPorSlug(params.slug);
  if (!negocio) throw noEncontrado("No encontramos este negocio.");
  const { code, kind, value, minOrderCents } = await validarCuponDelCliente({
    businessId: negocio.id,
    timezone: negocio.timezone,
    code: params.code,
    subtotalCents: params.subtotalCents,
    ahora: params.ahora ?? new Date(),
    ip: params.ip,
  });
  return { code, kind, value, minOrderCents };
}
