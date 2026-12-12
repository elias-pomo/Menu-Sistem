import "server-only";
import { revalidateTag } from "next/cache";
import { db, type Tx } from "@/lib/bd";
import { AppError, noEncontrado } from "@/lib/errores";
import { esUuid } from "@/lib/ids";
import { generarContrasenaTemporal } from "@/lib/tokens";
import { registrarAuditoria } from "@/modulos/auditoria";
import { hashearContrasena } from "@/modulos/autenticacion/contrasenas";
import { etiquetaMenu } from "@/modulos/menu";
import { fechaDeNegocio, negocioResuelto } from "@/modulos/negocio";
import { cubreHasta, estadoAbono } from "./abono";
import { registrarEnPlataforma } from "./auditoria";
import type { AbonoCambiosDatos, LocalNuevoDatos, PagoNuevoDatos } from "./esquemas";
import type { AdminSesion } from "./sesiones";

/**
 * Locales desde la plataforma (Fase 10): lista, alta, abono, pagos, suspensión y soporte. Cada cambio
 * queda en `platform_audit`; los que el local tiene que ver (suspensión, contraseña blanqueada)
 * también en su historial, con la acción `support.*`.
 */

const ZONA = "America/Argentina/Buenos_Aires";
export const hoyEnArgentina = (ahora = new Date()) => fechaDeNegocio(ahora, ZONA);
const aDia = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(0, 10) : null);
const deDia = (dia: string) => new Date(`${dia}T00:00:00Z`);
const campoInvalido = (campo: string, mensaje: string) => new AppError("VALIDATION_ERROR", "Revisá los datos.", { fields: { [campo]: mensaje } });

// Horario inicial de un local nuevo: todos los días de 11 a 23. El dueño lo ajusta en Ajustes.
const HORARIO_INICIAL = Array.from({ length: 7 }, (_, weekday) => ({ weekday, opensMin: 11 * 60, closesMin: 23 * 60 }));

export async function listarLocales(ahora = new Date()) {
  const hace30 = new Date(ahora.getTime() - 30 * 86_400_000);
  const [locales, ultimos, recientes] = await Promise.all([
    db.business.findMany({
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true, menuStyle: true, primaryColor: true, planName: true, monthlyFeeCents: true, paidUntil: true, suspendedAt: true, acceptingOrders: true, createdAt: true },
    }),
    db.order.groupBy({ by: ["businessId"], _max: { createdAt: true } }),
    db.order.groupBy({ by: ["businessId"], where: { createdAt: { gte: hace30 }, status: { not: "CANCELLED" } }, _count: { _all: true } }),
  ]);
  const ultimo = new Map(ultimos.map((u) => [u.businessId, u._max.createdAt]));
  const cantidad = new Map(recientes.map((r) => [r.businessId, r._count._all]));
  const hoy = hoyEnArgentina(ahora);
  return {
    hoy,
    ahora: ahora.getTime(),
    locales: locales.map((l) => {
      const paidUntil = aDia(l.paidUntil);
      return {
        ...l,
        paidUntil,
        suspendedAt: l.suspendedAt?.toISOString() ?? null,
        createdAt: l.createdAt.toISOString(),
        abono: estadoAbono({ monthlyFeeCents: l.monthlyFeeCents, paidUntil }, hoy),
        lastOrderAt: ultimo.get(l.id)?.toISOString() ?? null,
        orders30d: cantidad.get(l.id) ?? 0,
      };
    }),
  };
}

export type LocalDeLista = Awaited<ReturnType<typeof listarLocales>>["locales"][number];

async function buscar(id: string) {
  if (!esUuid(id)) throw noEncontrado("No encontramos ese local.");
  const local = await db.business.findUnique({ where: { id } });
  if (!local) throw noEncontrado("No encontramos ese local.");
  return local;
}

/** Ficha de un local para soporte: solo lectura, sin datos de los clientes de los pedidos. */
export async function obtenerLocal(id: string, ahora = new Date()) {
  const local = await buscar(id);
  const businessId = local.id;
  const hace30 = new Date(ahora.getTime() - 30 * 86_400_000);
  const [usuarios, pedidos, categorias, productos, agotados, pagos, registro, pedidos30, ultimoPedido] = await Promise.all([
    db.appUser.findMany({
      where: { businessId },
      orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
      select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true },
    }),
    db.order.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, publicCode: true, createdAt: true, status: true, fulfillment: true, totalCents: true },
    }),
    db.category.findMany({
      where: { businessId, archivedAt: null },
      orderBy: { position: "asc" },
      select: { id: true, name: true, isActive: true, _count: { select: { products: { where: { archivedAt: null } } } } },
    }),
    db.product.count({ where: { businessId, archivedAt: null } }),
    db.product.count({ where: { businessId, archivedAt: null, isSoldOut: true } }),
    db.subscriptionPayment.findMany({ where: { businessId }, orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }], take: 24, include: { admin: { select: { name: true } } } }),
    db.platformAudit.findMany({ where: { businessId }, orderBy: { createdAt: "desc" }, take: 30, include: { admin: { select: { name: true } } } }),
    db.order.count({ where: { businessId, createdAt: { gte: hace30 }, status: { not: "CANCELLED" } } }),
    db.order.findFirst({ where: { businessId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const hoy = hoyEnArgentina(ahora);
  const paidUntil = aDia(local.paidUntil);
  return {
    hoy,
    ahora: ahora.getTime(),
    local: {
      id: local.id,
      slug: local.slug,
      name: local.name,
      menuStyle: local.menuStyle,
      primaryColor: local.primaryColor,
      acceptingOrders: local.acceptingOrders,
      planName: local.planName,
      monthlyFeeCents: local.monthlyFeeCents,
      paidUntil,
      suspendedAt: local.suspendedAt?.toISOString() ?? null,
      suspendedReason: local.suspendedReason,
      createdAt: local.createdAt.toISOString(),
      abono: estadoAbono({ monthlyFeeCents: local.monthlyFeeCents, paidUntil }, hoy),
      orders30d: pedidos30,
      lastOrderAt: ultimoPedido?.createdAt.toISOString() ?? null,
    },
    usuarios: usuarios.map((u) => ({ ...u, lastLoginAt: u.lastLoginAt?.toISOString() ?? null })),
    pedidos: pedidos.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    menu: { categorias: categorias.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, productos: c._count.products })), productos, agotados },
    pagos: pagos.map((p) => ({
      id: p.id,
      amountCents: p.amountCents,
      paidOn: aDia(p.paidOn)!,
      method: p.method,
      months: p.months,
      coversUntil: aDia(p.coversUntil)!,
      note: p.note,
      admin: p.admin?.name ?? null,
    })),
    registro: registro.map((r) => ({ id: r.id, action: r.action, after: r.after, before: r.before, createdAt: r.createdAt.toISOString(), admin: r.admin?.name ?? null })),
  };
}

export type FichaLocal = Awaited<ReturnType<typeof obtenerLocal>>;

/** Alta: el local con un horario inicial y su dueño con una contraseña temporal, que se muestra una sola vez. */
export async function crearLocal(admin: AdminSesion, datos: LocalNuevoDatos) {
  const [slugUsado, emailUsado] = await Promise.all([
    db.business.findUnique({ where: { slug: datos.slug }, select: { id: true } }),
    db.appUser.findUnique({ where: { email: datos.ownerEmail }, select: { id: true } }),
  ]);
  if (slugUsado) throw campoInvalido("slug", "Ese link ya lo usa otro local.");
  if (emailUsado) throw campoInvalido("ownerEmail", "Ese email ya tiene un usuario.");

  const contrasena = generarContrasenaTemporal();
  const passwordHash = await hashearContrasena(contrasena);
  const local = await db.$transaction(async (tx) => {
    const creado = await tx.business.create({
      data: {
        slug: datos.slug,
        name: datos.name,
        menuStyle: datos.menuStyle,
        primaryColor: datos.primaryColor.toLowerCase(),
        planName: datos.planName,
        monthlyFeeCents: datos.monthlyFeeCents,
        openingHours: { create: HORARIO_INICIAL },
      },
    });
    const dueno = await tx.appUser.create({ data: { businessId: creado.id, email: datos.ownerEmail, name: datos.ownerName, role: "OWNER", passwordHash } });
    await registrarEnPlataforma(tx, {
      adminId: admin.adminId,
      businessId: creado.id,
      action: "business.created",
      entityType: "business",
      entityId: creado.id,
      after: { name: creado.name, slug: creado.slug, planName: creado.planName, monthlyFeeCents: creado.monthlyFeeCents, owner: { name: dueno.name, email: dueno.email } },
    });
    return creado;
  });
  return { local: { id: local.id, slug: local.slug, name: local.name }, dueno: { email: datos.ownerEmail, contrasenaTemporal: contrasena } };
}

export async function cambiarAbono(admin: AdminSesion, id: string, cambios: AbonoCambiosDatos) {
  const local = await buscar(id);
  const antes = { planName: local.planName, monthlyFeeCents: local.monthlyFeeCents, paidUntil: aDia(local.paidUntil) };
  await db.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: local.id },
      data: {
        ...(cambios.planName !== undefined && { planName: cambios.planName }),
        ...(cambios.monthlyFeeCents !== undefined && { monthlyFeeCents: cambios.monthlyFeeCents }),
        ...(cambios.paidUntil !== undefined && { paidUntil: cambios.paidUntil ? deDia(cambios.paidUntil) : null }),
      },
    });
    await registrarEnPlataforma(tx, { adminId: admin.adminId, businessId: local.id, action: "subscription.updated", entityType: "business", entityId: local.id, before: antes, after: cambios });
  });
}

/** Registra un pago recibido a mano y corre el "pagado hasta" del local. */
export async function registrarPago(admin: AdminSesion, id: string, pago: PagoNuevoDatos) {
  const local = await buscar(id);
  return db.$transaction(async (tx) => {
    // Se relee dentro de la transacción y se bloquea la fila: dos pagos a la vez no pisan la fecha.
    const [fila] = await tx.$queryRaw<{ paid_until: Date | null }[]>`SELECT paid_until FROM business WHERE id = ${local.id}::uuid FOR UPDATE`;
    const anterior = aDia(fila?.paid_until ?? null);
    const hasta = cubreHasta(anterior, pago.paidOn, pago.months);
    const creado = await tx.subscriptionPayment.create({
      data: { businessId: local.id, amountCents: pago.amountCents, paidOn: deDia(pago.paidOn), method: pago.method, months: pago.months, coversUntil: deDia(hasta), note: pago.note || null, adminId: admin.adminId },
    });
    await tx.business.update({ where: { id: local.id }, data: { paidUntil: deDia(hasta) } });
    await registrarEnPlataforma(tx, {
      adminId: admin.adminId,
      businessId: local.id,
      action: "payment.recorded",
      entityType: "subscription_payment",
      entityId: creado.id,
      before: { paidUntil: anterior },
      after: { ...pago, paidUntil: hasta },
    });
    return { paidUntil: hasta };
  });
}

/** Suspender: el menú se sigue viendo pero no toma pedidos. Se invalida la caché del menú público. */
export async function cambiarSuspension(admin: AdminSesion, id: string, suspender: boolean, motivo: string | null) {
  const local = await buscar(id);
  if (Boolean(local.suspendedAt) === suspender) return;
  await db.$transaction(async (tx: Tx) => {
    await tx.business.update({ where: { id: local.id }, data: suspender ? { suspendedAt: new Date(), suspendedReason: motivo || null } : { suspendedAt: null, suspendedReason: null } });
    const action = suspender ? "business.suspended" : "business.reactivated";
    await registrarEnPlataforma(tx, { adminId: admin.adminId, businessId: local.id, action, entityType: "business", entityId: local.id, after: suspender ? { reason: motivo || null } : undefined });
    await registrarAuditoria(tx, { businessId: negocioResuelto(local.id), userId: null, action: suspender ? "support.business_suspended" : "support.business_reactivated", entityType: "business", entityId: local.id });
  });
  revalidateTag(etiquetaMenu(local.slug), { expire: 0 });
}

/** Soporte: contraseña temporal nueva para un usuario del local. Cierra sus sesiones; se muestra una sola vez. */
export async function blanquearContrasena(admin: AdminSesion, businessId: string, userId: string) {
  const local = await buscar(businessId);
  if (!esUuid(userId)) throw noEncontrado("No encontramos ese usuario.");
  const usuario = await db.appUser.findFirst({ where: { id: userId, businessId: local.id } });
  if (!usuario) throw noEncontrado("No encontramos ese usuario.");
  const contrasena = generarContrasenaTemporal();
  const passwordHash = await hashearContrasena(contrasena);
  await db.$transaction(async (tx) => {
    await tx.appUser.update({ where: { id: usuario.id }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: usuario.id } });
    await registrarEnPlataforma(tx, { adminId: admin.adminId, businessId: local.id, action: "user.password_reset", entityType: "app_user", entityId: usuario.id, after: { name: usuario.name, email: usuario.email } });
    await registrarAuditoria(tx, { businessId: negocioResuelto(local.id), userId: null, action: "support.password_reset", entityType: "app_user", entityId: usuario.id, after: { name: usuario.name } });
  });
  return { email: usuario.email, contrasenaTemporal: contrasena };
}
