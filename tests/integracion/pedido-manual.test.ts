import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/bd";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { cambiarEstado, crearPedidoManual, listarPedidosPanel, PedidoManual, type PedidoManualDatos } from "@/modulos/pedidos";
import { borrarPedidos, hayBase, negocioSeed, sesionDe } from "./ayudantes";

/** Pedidos que carga el personal, sobre la-esquina del seed (mínimo $ 5.000, envío $ 1.500). */
describe.skipIf(!hayBase)("pedido cargado por el local (integración)", () => {
  let A: Awaited<ReturnType<typeof negocioSeed>>;
  let personal: UsuarioSesion;
  let gaseosa: { id: string; priceCents: number };
  const creados: string[] = [];

  beforeAll(async () => {
    A = await negocioSeed("la-esquina");
    personal = await sesionDe("la-esquina", "STAFF");
    gaseosa = await db.product.findFirstOrThrow({ where: { businessId: A.id, name: "Gaseosa 1,5 L" } });
  });
  afterAll(async () => {
    await borrarPedidos(creados);
    await db.product.update({ where: { id: gaseosa.id }, data: { stock: null } });
    await db.business.update({ where: { id: A.id }, data: { acceptingOrders: true, suspendedAt: null } });
    await db.$disconnect();
  });

  const datos = (cambios: Record<string, unknown> = {}): PedidoManualDatos =>
    PedidoManual.parse({
      clientRequestId: randomUUID(),
      source: "WHATSAPP",
      fulfillment: "PICKUP",
      customer: {},
      payment: { method: "CASH" },
      items: [{ productId: gaseosa.id, quantity: 1 }],
      ...cambios,
    });
  async function crear(d: PedidoManualDatos, sesion = personal) {
    const r = await crearPedidoManual(sesion, d);
    creados.push(r.pedido.id);
    return r;
  }

  it("entra confirmado, sin celular ni mínimo, con el total del servidor y quién lo cargó", async () => {
    const { pedido, repetido } = await crear(datos({ estimatedMinutes: 30 }));
    expect(repetido).toBe(false);
    expect(pedido).toMatchObject({ status: "CONFIRMED", source: "WHATSAPP", customerName: "Cliente de WhatsApp", customerPhone: null, totalCents: gaseosa.priceCents, estimatedMinutes: 30, paidAt: null });
    expect(pedido.confirmedAt).not.toBeNull();
    const historia = await db.orderStatusHistory.findMany({ where: { orderId: pedido.id } });
    expect(historia).toEqual([expect.objectContaining({ toStatus: "CONFIRMED", userId: personal.userId })]);
    expect(await db.auditLog.count({ where: { entityId: pedido.id, action: "order.created_by_staff", userId: personal.userId } })).toBe(1);
    expect((await listarPedidosPanel(personal, null)).orders.map((o) => o.id)).toContain(pedido.id);
  });

  it("normaliza el celular, cobra el envío y puede entrar cobrado", async () => {
    const { pedido } = await crear(
      datos({ source: "PHONE", fulfillment: "DELIVERY", customer: { name: " Ana ", phone: "381 555 2199" }, address: { neighborhood: "Centro", street: "Muñecas 100" }, paid: true }),
    );
    expect(pedido).toMatchObject({ customerName: "Ana", customerPhone: "+5493815552199", deliveryFeeCents: A.deliveryFeeCents, totalCents: gaseosa.priceCents + A.deliveryFeeCents });
    expect(pedido.paidAt).not.toBeNull();
  });

  it("el mismo envío dos veces crea un solo pedido", async () => {
    const d = datos();
    const uno = await crear(d);
    const dos = await crear(d);
    expect(dos.repetido).toBe(true);
    expect(dos.pedido.id).toBe(uno.pedido.id);
  });

  it("descuenta el stock, no deja vender de más y al cancelar lo devuelve", async () => {
    await db.product.update({ where: { id: gaseosa.id }, data: { stock: 2 } });
    const { pedido } = await crear(datos({ items: [{ productId: gaseosa.id, quantity: 2 }] }));
    const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: gaseosa.id } })).stock;
    expect(await stock()).toBe(0);
    await expect(crearPedidoManual(personal, datos())).rejects.toMatchObject({ code: "MENU_CHANGED" });
    await cambiarEstado(personal, pedido.id, { toStatus: "CANCELLED", expectedStatus: "CONFIRMED", cancelReason: "CUSTOMER_REQUEST" });
    expect(await stock()).toBe(2);
    await db.product.update({ where: { id: gaseosa.id }, data: { stock: null } });
  });

  it("se puede cargar en pausa, pero no con el local suspendido", async () => {
    await db.business.update({ where: { id: A.id }, data: { acceptingOrders: false } });
    await crear(datos());
    await db.business.update({ where: { id: A.id }, data: { acceptingOrders: true, suspendedAt: new Date() } });
    await expect(crearPedidoManual(personal, datos())).rejects.toMatchObject({ code: "NOT_ACCEPTING_ORDERS" });
    await db.business.update({ where: { id: A.id }, data: { suspendedAt: null } });
  });

  it("no acepta productos de otro negocio, un pago que no alcanza ni el origen del menú", async () => {
    const B = await negocioSeed("don-pepe");
    const ajeno = await db.product.findFirstOrThrow({ where: { businessId: B.id } });
    await expect(crearPedidoManual(personal, datos({ items: [{ productId: ajeno.id, quantity: 1 }] }))).rejects.toMatchObject({ code: "MENU_CHANGED" });
    await expect(crearPedidoManual(personal, datos({ payment: { method: "CASH", changeFor: 100 } }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(PedidoManual.safeParse({ ...datos(), source: "WEB" }).success).toBe(false);
    expect(PedidoManual.safeParse({ ...datos(), fulfillment: "DELIVERY" }).success).toBe(false);
  });
});
