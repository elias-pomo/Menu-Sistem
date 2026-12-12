import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/bd";
import { sha256Hex } from "@/lib/tokens";
import { crearSesion, hashearContrasena, validarSesion } from "@/modulos/autenticacion";
import { crearPedido, PedidoNuevo } from "@/modulos/pedidos";
import {
  blanquearContrasena,
  cambiarSuspension,
  crearLocal,
  iniciarSesionPlataforma,
  listarLocales,
  LocalNuevo,
  obtenerLocal,
  registrarPago,
  validarSesionPlataforma,
  type AdminSesion,
} from "@/modulos/plataforma";
import { borrarPedidos, hayBase, negocioSeed } from "./ayudantes";

/** Plataforma (Fase 10). Usa el seed (don-pepe) y crea un local propio que borra al final. */
const CLAVE = "clave-de-prueba-plataforma";
const EMAIL = "test@plataforma.test";
const SLUG = `prueba-pf-${randomUUID().slice(0, 8)}`;

describe.skipIf(!hayBase)("plataforma (integración)", () => {
  let admin: AdminSesion;
  let localId: string;

  beforeAll(async () => {
    await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "plataforma-" } } });
    const creado = await db.platformAdmin.upsert({
      where: { email: EMAIL },
      update: { passwordHash: await hashearContrasena(CLAVE), isActive: true },
      create: { email: EMAIL, name: "Admin de prueba", passwordHash: await hashearContrasena(CLAVE) },
    });
    admin = { adminId: creado.id, name: creado.name, email: creado.email, sessionHash: "test" };
  });

  afterAll(async () => {
    const locales = await db.business.findMany({ where: { slug: { startsWith: "prueba-pf-" } }, select: { id: true } });
    const ids = locales.map((l) => l.id);
    await db.session.deleteMany({ where: { user: { businessId: { in: ids } } } });
    await db.auditLog.deleteMany({ where: { businessId: { in: ids } } });
    await db.appUser.deleteMany({ where: { businessId: { in: ids } } });
    await db.openingHour.deleteMany({ where: { businessId: { in: ids } } });
    await db.business.deleteMany({ where: { id: { in: ids } } });
    const pepe = await negocioSeed("don-pepe");
    await db.business.update({ where: { id: pepe.id }, data: { suspendedAt: null, suspendedReason: null } });
    await db.platformAdmin.deleteMany({ where: { email: EMAIL } });
    await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "plataforma-" } } });
    await db.$disconnect();
  });

  it("ingreso: datos incorrectos dan error genérico; el 6.º intento queda bloqueado", async () => {
    await expect(iniciarSesionPlataforma({ email: "nadie@x.com", password: CLAVE, ip: null, userAgent: null })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    for (let i = 0; i < 5; i++) await iniciarSesionPlataforma({ email: EMAIL, password: "mal", ip: "10.9.9.9", userAgent: null }).catch(() => {});
    await expect(iniciarSesionPlataforma({ email: EMAIL, password: CLAVE, ip: "10.9.9.9", userAgent: null })).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "plataforma-" } } });
    const { token } = await iniciarSesionPlataforma({ email: EMAIL.toUpperCase(), password: CLAVE, ip: null, userAgent: null });
    expect(await validarSesionPlataforma(token)).toMatchObject({ email: EMAIL });
    expect(await db.platformSession.findUnique({ where: { id: sha256Hex(token) } })).not.toBeNull();
  });

  it("las sesiones no se cruzan: la de un local no sirve en la plataforma ni al revés", async () => {
    const dueno = await db.appUser.findUniqueOrThrow({ where: { email: "owner@don-pepe.test" } });
    const { token: delPanel } = await crearSesion(dueno.id, null);
    expect(await validarSesionPlataforma(delPanel)).toBeNull();
    const { token: dePlataforma } = await iniciarSesionPlataforma({ email: EMAIL, password: CLAVE, ip: null, userAgent: null });
    expect(await validarSesion(dePlataforma)).toBeNull();
  });

  it("la sesión de la plataforma vence a las 12 horas", async () => {
    const { token } = await iniciarSesionPlataforma({ email: EMAIL, password: CLAVE, ip: null, userAgent: null });
    expect(await validarSesionPlataforma(token, new Date(Date.now() + 11 * 3_600_000))).not.toBeNull();
    expect(await validarSesionPlataforma(token, new Date(Date.now() + 13 * 3_600_000))).toBeNull();
  });

  it("alta de local: horario, dueño con contraseña temporal y registro; link y email no se repiten", async () => {
    const datos = LocalNuevo.parse({ name: "Prueba PF", slug: SLUG, menuStyle: "NOCTURNO", primaryColor: "#15803D", ownerName: "Dueña PF", ownerEmail: `duena@${SLUG}.test`, planName: "Básico", monthlyFeeCents: 2_500_000 });
    const { local, dueno } = await crearLocal(admin, datos);
    localId = local.id;
    expect(dueno.contrasenaTemporal).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/);
    const guardado = await db.business.findUniqueOrThrow({ where: { id: local.id }, include: { openingHours: true, users: true } });
    expect(guardado).toMatchObject({ menuStyle: "NOCTURNO", primaryColor: "#15803d", monthlyFeeCents: 2_500_000, paidUntil: null });
    expect(guardado.openingHours).toHaveLength(7);
    expect(guardado.users).toEqual([expect.objectContaining({ role: "OWNER", email: `duena@${SLUG}.test` })]);
    expect(await db.platformAudit.count({ where: { businessId: local.id, action: "business.created" } })).toBe(1);

    await expect(crearLocal(admin, { ...datos, ownerEmail: "otra@x.test" })).rejects.toMatchObject({ fields: { slug: "Ese link ya lo usa otro local." } });
    await expect(crearLocal(admin, { ...datos, slug: `${SLUG}-b`, ownerEmail: "owner@don-pepe.test" })).rejects.toMatchObject({ fields: { ownerEmail: "Ese email ya tiene un usuario." } });
  });

  it("pagos: corren el pagado hasta y la lista muestra el estado", async () => {
    expect(await registrarPago(admin, localId, { amountCents: 2_500_000, paidOn: "2026-12-12", method: "Efectivo", months: 1 })).toEqual({ paidUntil: "2027-01-11" });
    expect(await registrarPago(admin, localId, { amountCents: 5_000_000, paidOn: "2027-01-10", method: "Transferencia", months: 2, note: "Ene y feb" })).toEqual({ paidUntil: "2027-03-11" });
    const ficha = await obtenerLocal(localId, new Date("2027-03-08T12:00:00-03:00"));
    expect(ficha.local.abono).toEqual({ tipo: "POR_VENCER", hasta: "2027-03-11", dias: 3 });
    expect(ficha.pagos.map((p) => p.coversUntil)).toEqual(["2027-03-11", "2027-01-11"]);
    const { locales } = await listarLocales(new Date("2027-03-20T12:00:00-03:00"));
    expect(locales.find((l) => l.id === localId)?.abono).toEqual({ tipo: "ATRASADO", hasta: "2027-03-11", dias: 9 });
    await expect(registrarPago(admin, randomUUID(), { amountCents: 1, paidOn: "2027-01-10", method: "Otro", months: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("suspendido: no toma pedidos, el local lo ve en su historial y al reactivar vuelve", async () => {
    const pepe = await negocioSeed("don-pepe");
    const producto = await db.product.findFirstOrThrow({ where: { businessId: pepe.id, name: "DP Gaseosa 1,5 L" } });
    const datos = () =>
      PedidoNuevo.parse({
        clientRequestId: randomUUID(),
        menuVersion: pepe.menuVersion,
        fulfillment: "PICKUP",
        customer: { name: "Cliente PF", phone: "381 555 3001" },
        payment: { method: "CASH" },
        items: [{ productId: producto.id, quantity: 1, optionIds: [] }],
      });
    const ABIERTO = new Date("2026-10-21T21:00:00-03:00");
    await cambiarSuspension(admin, pepe.id, true, "Prueba");
    await expect(crearPedido({ slug: "don-pepe", datos: datos(), ip: null, ahora: ABIERTO })).rejects.toMatchObject({ code: "NOT_ACCEPTING_ORDERS", message: "Por ahora no estamos tomando pedidos." });
    expect(await db.auditLog.count({ where: { businessId: pepe.id, action: "support.business_suspended", userId: null } })).toBeGreaterThan(0);

    await cambiarSuspension(admin, pepe.id, false, null);
    const { pedido } = await crearPedido({ slug: "don-pepe", datos: datos(), ip: null, ahora: ABIERTO });
    const creado = await db.order.findUniqueOrThrow({ where: { publicToken: pedido.token }, select: { id: true } });
    await borrarPedidos([creado.id]);
  });

  it("soporte: contraseña nueva solo para un usuario del local, cierra sus sesiones y queda registrada", async () => {
    const dueno = await db.appUser.findFirstOrThrow({ where: { businessId: localId } });
    const { token } = await crearSesion(dueno.id, null);
    const { contrasenaTemporal } = await blanquearContrasena(admin, localId, dueno.id);
    expect(contrasenaTemporal).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/);
    expect(await validarSesion(token)).toBeNull();
    expect(await db.auditLog.count({ where: { businessId: localId, action: "support.password_reset" } })).toBe(1);
    // Un usuario de otro local, aunque exista, da 404.
    const ajeno = await db.appUser.findUniqueOrThrow({ where: { email: "owner@don-pepe.test" } });
    await expect(blanquearContrasena(admin, localId, ajeno.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
