import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/bd";
import {
  archivarTrabajo,
  avanzarReparacion,
  cancelarReparacion,
  crearReparacion,
  crearTrabajo,
  editarTrabajo,
  enviarPresupuesto,
  listarReparaciones,
  LIMITES_REPARACIONES,
  marcarRespuesta,
  obtenerSeguimientoReparacion,
  responderPresupuestoDelCliente,
  type ReparacionNuevaDatos,
} from "@/modulos/reparaciones";
import { hayBase, negocioSeed, sesionDe } from "./ayudantes";

vi.mock("next/cache", async (original) => ({ ...(await original<typeof import("next/cache")>()), revalidateTag: vi.fn() }));

const slug = "la-esquina";

describe.skipIf(!hayBase)("reparaciones", () => {
  let negocio: Awaited<ReturnType<typeof negocioSeed>>;
  let pantalla: { id: string; priceCents: number };
  let bateria: { id: string; priceCents: number };

  const datos = (cambios: Partial<ReparacionNuevaDatos> = {}): ReparacionNuevaDatos => ({
    clientRequestId: randomUUID(),
    deviceType: "PHONE",
    deviceBrand: "Samsung",
    deviceModel: "Galaxy A54",
    services: [pantalla, bateria].map((t) => ({ id: t.id, expectedCents: t.priceCents })),
    diagnosis: false,
    fault: "Se cayó",
    details: "Texto privado del cliente",
    intake: "DROP_OFF",
    customer: { name: "Cliente de prueba", phone: "+5493815557777" },
    address: null,
    ...cambios,
  });
  const crear = (cambios?: Partial<ReparacionNuevaDatos>) => crearReparacion({ slug, datos: datos(cambios), ip: null });
  const idDe = async (token: string) => (await db.repair.findUniqueOrThrow({ where: { publicToken: token } })).id;

  async function limpiar() {
    const where = { businessId: negocio.id };
    await db.$transaction([
      db.repairItem.deleteMany({ where }),
      db.repairStatusHistory.deleteMany({ where }),
      db.repair.deleteMany({ where }),
      db.auditLog.deleteMany({ where: { ...where, entityType: { in: ["repair", "repair_service"] } } }),
    ]);
  }

  beforeAll(async () => {
    negocio = await negocioSeed(slug);
    await limpiar();
    await db.business.update({ where: { id: negocio.id }, data: { repairsEnabled: true, acceptingOrders: true, deliveryEnabled: true } });
    const nuevo = (name: string, priceCents: number) => db.repairService.create({ data: { businessId: negocio.id, name, priceCents, position: 0 } });
    pantalla = await nuevo("Pantalla", 9_500_000);
    bateria = await nuevo("Batería", 4_800_000);
  });
  beforeEach(limpiar);
  afterAll(async () => {
    await limpiar();
    await db.repairService.deleteMany({ where: { businessId: negocio.id } });
    const { repairsEnabled, acceptingOrders, deliveryEnabled } = negocio;
    await db.business.update({ where: { id: negocio.id }, data: { repairsEnabled, acceptingOrders, deliveryEnabled } });
  });

  it("suma los trabajos con los precios de la base y guarda una copia", async () => {
    const { reparacion } = await crear();
    expect(reparacion).toMatchObject({ status: "REQUESTED", totalCents: 14_300_000 });
    const guardada = await db.repair.findUniqueOrThrow({ where: { publicToken: reparacion.token }, include: { items: true, statusHistory: true } });
    expect(guardada.items.map((i) => i.name).sort()).toEqual(["Batería", "Pantalla"]);
    expect(guardada.statusHistory).toHaveLength(1);
  });

  it("el retiro a domicilio suma el costo de envío; sin trabajos no hay precio de arreglo", async () => {
    const { reparacion } = await crear({ services: [], diagnosis: true, intake: "HOME_PICKUP", address: { street: "Mz 1", neighborhood: "Centro", reference: null } });
    expect(reparacion.totalCents).toBe(negocio.deliveryFeeCents);
  });

  it("el mismo envío, repetido o en paralelo, crea una sola", async () => {
    const d = datos();
    const envios = await Promise.all([1, 2, 3].map(() => crearReparacion({ slug, datos: d, ip: null })));
    expect(new Set(envios.map((e) => e.reparacion.token)).size).toBe(1);
    expect(envios.filter((e) => !e.repetida)).toHaveLength(1);
  });

  it("rechaza un precio viejo y un trabajo de otro local", async () => {
    await expect(crear({ services: [{ id: pantalla.id, expectedCents: 1 }] })).rejects.toMatchObject({ code: "MENU_CHANGED" });
    const otro = await negocioSeed("don-pepe");
    const ajeno = await db.repairService.create({ data: { businessId: otro.id, name: "Ajeno", priceCents: 100, position: 0 } });
    try {
      await expect(crear({ services: [{ id: ajeno.id, expectedCents: 100 }] })).rejects.toMatchObject({ code: "MENU_CHANGED" });
    } finally {
      await db.repairService.delete({ where: { id: ajeno.id } });
    }
  });

  it("no acepta solicitudes en pausa ni en un local sin servicio técnico", async () => {
    await db.business.update({ where: { id: negocio.id }, data: { acceptingOrders: false } });
    await expect(crear()).rejects.toMatchObject({ code: "NOT_ACCEPTING_ORDERS" });
    await db.business.update({ where: { id: negocio.id }, data: { acceptingOrders: true } });
    await expect(crearReparacion({ slug: "don-pepe", datos: datos(), ip: null })).rejects.toMatchObject({ code: "REPAIRS_DISABLED" });
  });

  it("corta después de varias solicitudes sin recibir del mismo celular", async () => {
    for (let i = 0; i < LIMITES_REPARACIONES.solicitadasPorCelular; i++) await crear();
    await expect(crear()).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("el seguimiento no muestra datos del cliente y solo existe en su local", async () => {
    const { reparacion } = await crear();
    const vista = await obtenerSeguimientoReparacion(slug, reparacion.token, null);
    expect(vista?.code).toBe(reparacion.code);
    expect(JSON.stringify(vista)).not.toMatch(/Cliente de prueba|5557777|Texto privado|Se cayó/);
    expect(await obtenerSeguimientoReparacion("don-pepe", reparacion.token, null)).toBeNull();
  });

  it("avanza hasta entregada, y un estado viejo da conflicto", async () => {
    const sesion = await sesionDe(slug, "STAFF");
    const id = await idDe((await crear()).reparacion.token);
    expect(await avanzarReparacion(sesion, id, "REQUESTED")).toMatchObject({ status: "RECEIVED" });
    await expect(avanzarReparacion(sesion, id, "REQUESTED")).rejects.toMatchObject({ code: "STATUS_CONFLICT" });
    for (const estado of ["RECEIVED", "REPAIRING", "READY"] as const) await avanzarReparacion(sesion, id, estado);
    const final = await db.repair.findUniqueOrThrow({ where: { id }, include: { statusHistory: true } });
    expect(final.status).toBe("DELIVERED");
    expect(final.receivedAt && final.readyAt && final.deliveredAt).toBeTruthy();
    expect(final.statusHistory).toHaveLength(5);
    await expect(avanzarReparacion(sesion, id, "DELIVERED")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("cancelar guarda el motivo y deja auditoría; otro local no la ve ni la toca", async () => {
    const id = await idDe((await crear()).reparacion.token);
    const ajena = await sesionDe("don-pepe", "OWNER");
    await expect(cancelarReparacion(ajena, id, { expectedStatus: "REQUESTED", reason: "OTHER", note: null })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await listarReparaciones(ajena, null)).repairs.some((r) => r.id === id)).toBe(false);
    const propia = await sesionDe(slug, "MANAGER");
    expect(await cancelarReparacion(propia, id, { expectedStatus: "REQUESTED", reason: "NO_PARTS", note: null })).toMatchObject({ status: "CANCELLED", cancelReason: "NO_PARTS" });
    expect(await db.auditLog.count({ where: { entityId: id, action: "repair.cancelled" } })).toBe(1);
  });

  describe("presupuesto", () => {
    const nuevo = (items = [{ name: "Placa", priceCents: 6_000_000 }]) => ({ expectedStatus: "RECEIVED" as const, items, note: "Se mojó" });
    /** Reparación "no sé qué tiene", ya en el local, con diagnóstico de $ 10.000 y 90 días de garantía. */
    async function enElLocal(cambios?: Partial<ReparacionNuevaDatos>) {
      const { reparacion } = await crear({ services: [], diagnosis: true, ...cambios });
      const id = await idDe(reparacion.token);
      const sesion = await sesionDe(slug, "STAFF");
      await avanzarReparacion(sesion, id, "REQUESTED");
      return { id, token: reparacion.token, sesion };
    }
    const responder = (token: string, approve: boolean, quotedAt: string) => responderPresupuestoDelCliente(slug, token, { approve, quotedAt });

    beforeAll(() => db.business.update({ where: { id: negocio.id }, data: { diagnosisFeeCents: 1_000_000, repairWarrantyDays: 90 } }));
    afterAll(() => db.business.update({ where: { id: negocio.id }, data: { diagnosisFeeCents: negocio.diagnosisFeeCents, repairWarrantyDays: negocio.repairWarrantyDays } }));

    it("el cliente lo ve y lo acepta: pasa a ser la reparación, sin cobrar el diagnóstico, y al entregar queda la garantía", async () => {
      const { id, token, sesion } = await enElLocal();
      const { quote } = await enviarPresupuesto(sesion, id, nuevo());
      expect(await obtenerSeguimientoReparacion(slug, token, null)).toMatchObject({ quote: { items: [{ name: "Placa" }], note: "Se mojó" }, diagnosisFeeCents: 1_000_000 });
      await expect(avanzarReparacion(sesion, id, "RECEIVED")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

      expect(await responder(token, true, quote!.quotedAt)).toMatchObject({ cambio: true });
      expect(await responder(token, true, quote!.quotedAt)).toMatchObject({ cambio: false }); // doble toque
      await expect(responder(token, false, quote!.quotedAt)).rejects.toMatchObject({ code: "STATUS_CONFLICT" });
      expect(await obtenerSeguimientoReparacion(slug, token, null)).toMatchObject({ quote: null, quoteStatus: "APPROVED", items: [{ name: "Placa" }], totalCents: 6_000_000 });

      for (const estado of ["RECEIVED", "REPAIRING"] as const) await avanzarReparacion(sesion, id, estado);
      const { warrantyUntil } = await avanzarReparacion(sesion, id, "READY");
      const dias = (new Date(warrantyUntil!).getTime() - Date.now()) / 86_400_000;
      expect(dias).toBeGreaterThan(88);
      expect(dias).toBeLessThan(91);
    });

    it("si lo rechaza y no había otro trabajo, se cobra solo el diagnóstico y no avanza", async () => {
      const { id, token, sesion } = await enElLocal();
      const { quote } = await enviarPresupuesto(sesion, id, nuevo());
      await responder(token, false, quote!.quotedAt);
      expect(await obtenerSeguimientoReparacion(slug, token, null)).toMatchObject({ items: [{ name: "Diagnóstico", priceCents: 1_000_000 }], totalCents: 1_000_000 });
      await expect(avanzarReparacion(sesion, id, "RECEIVED")).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
      // Un segundo presupuesto que sí acepta: el diagnóstico deja de cobrarse.
      const otro = await enviarPresupuesto(sesion, id, nuevo([{ name: "Limpieza", priceCents: 2_000_000 }]));
      expect(await marcarRespuesta(sesion, id, { approve: true, quotedAt: otro.quote!.quotedAt })).toMatchObject({ totalCents: 2_000_000, items: [{ name: "Limpieza" }] });
    });

    it("rechazar un arreglo extra deja lo que ya estaba pedido", async () => {
      const { id, token, sesion } = await enElLocal({ services: [{ id: bateria.id, expectedCents: bateria.priceCents }], diagnosis: false });
      const { quote } = await enviarPresupuesto(sesion, id, nuevo());
      await responder(token, false, quote!.quotedAt);
      expect(await avanzarReparacion(sesion, id, "RECEIVED")).toMatchObject({ status: "REPAIRING", totalCents: bateria.priceCents });
    });

    it("no se responde un presupuesto que ya fue reemplazado, ni desde otro local", async () => {
      const { id, token, sesion } = await enElLocal();
      const primero = await enviarPresupuesto(sesion, id, nuevo());
      await new Promise((r) => setTimeout(r, 5));
      const segundo = await enviarPresupuesto(sesion, id, nuevo([{ name: "Placa", priceCents: 9_000_000 }]));
      await expect(responder(token, true, primero.quote!.quotedAt)).rejects.toMatchObject({ code: "STATUS_CONFLICT" });
      await expect(responderPresupuestoDelCliente("don-pepe", token, { approve: true, quotedAt: segundo.quote!.quotedAt })).rejects.toMatchObject({ code: "NOT_FOUND" });
      const ajena = await sesionDe("don-pepe", "OWNER");
      await expect(enviarPresupuesto(ajena, id, nuevo())).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(marcarRespuesta(ajena, id, { approve: true, quotedAt: segundo.quote!.quotedAt })).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("no se puede mandar antes de recibir el equipo ni con un estado viejo", async () => {
      const id = await idDe((await crear()).reparacion.token);
      const sesion = await sesionDe(slug, "STAFF");
      await expect(enviarPresupuesto(sesion, id, { ...nuevo(), expectedStatus: "REQUESTED" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
      await expect(enviarPresupuesto(sesion, id, nuevo())).rejects.toMatchObject({ code: "STATUS_CONFLICT" });
    });
  });

  it("con envío por barrio, el retiro cobra el de la zona y rechaza los que no están", async () => {
    await db.deliveryZone.createMany({
      data: [
        { businessId: negocio.id, name: "Villa Luján", feeCents: 320_000, position: 0 },
        { businessId: negocio.id, name: "Centro", feeCents: 100_000, position: 1 },
      ],
    });
    try {
      const direccion = (neighborhood: string) => ({ intake: "HOME_PICKUP" as const, address: { street: "Mz 1", neighborhood, reference: null } });
      expect((await crear({ services: [], diagnosis: true, ...direccion("villa lujan") })).reparacion.totalCents).toBe(320_000);
      await expect(crear(direccion("Otro"))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      // Con una sola zona es la cobertura: se cobra esa y queda el barrio que escribió el cliente.
      await db.deliveryZone.deleteMany({ where: { businessId: negocio.id, name: "Centro" } });
      const { reparacion } = await crear({ services: [], diagnosis: true, ...direccion("El Palomar") });
      expect(reparacion.totalCents).toBe(320_000);
      expect((await db.repair.findFirstOrThrow({ where: { publicToken: reparacion.token } })).addressNeighborhood).toBe("El Palomar");
    } finally {
      await db.deliveryZone.deleteMany({ where: { businessId: negocio.id } });
    }
  });

  it("los trabajos los maneja el encargado, no el personal ni otro local", async () => {
    const encargado = await sesionDe(slug, "MANAGER");
    const nuevo = { name: "Pin de carga", description: "Con repuesto", priceCents: 3_500_000 };
    const personal = await sesionDe(slug, "STAFF");
    await expect(crearTrabajo(personal, nuevo)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const t = await crearTrabajo(encargado, nuevo);
    expect(await editarTrabajo(encargado, t.id, { isActive: false })).toMatchObject({ isActive: false, description: "Con repuesto" });
    await expect(editarTrabajo(await sesionDe("don-pepe", "OWNER"), t.id, { priceCents: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await archivarTrabajo(encargado, t.id);
    await expect(archivarTrabajo(encargado, t.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
