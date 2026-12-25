import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/bd";
import { guardarAjustes } from "@/modulos/ajustes";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { activarCupon, archivarCupon, consultarCupon, crearCupon, CuponNuevo, listarCupones } from "@/modulos/cupones";
import { cambiarDisponibilidad, editarProducto, importarProductos } from "@/modulos/menu";
import { cambiarEstado, crearPedido, PedidoNuevo } from "@/modulos/pedidos";
import { borrarPedidos, hayBase, negocioSeed, sesionDe } from "./ayudantes";

/** Stock por cantidad, cupones y envío por barrio, sobre la-esquina del seed. Restaura todo al final. */
const ABIERTO = new Date("2026-10-21T21:00:00-03:00"); // miércoles

describe.skipIf(!hayBase)("stock, cupones y zonas (integración)", () => {
  let A: Awaited<ReturnType<typeof negocioSeed>>;
  let duenio: UsuarioSesion;
  let personal: UsuarioSesion;
  let gaseosa: { id: string; priceCents: number };
  let telefonoN = 0;

  const datos = (cambios: Record<string, unknown> = {}) =>
    PedidoNuevo.parse({
      clientRequestId: randomUUID(),
      menuVersion: 1,
      fulfillment: "PICKUP",
      customer: { name: "Cliente Test", phone: `381 555 21${String(++telefonoN).padStart(2, "0")}` },
      payment: { method: "CASH" },
      items: [{ productId: gaseosa.id, quantity: 2 }],
      ...cambios,
    });
  const crear = (d = datos()) => crearPedido({ slug: "la-esquina", datos: d, ip: null, ahora: ABIERTO });
  const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: gaseosa.id } })).stock;
  const ponerStock = (n: number | null) => db.product.update({ where: { id: gaseosa.id }, data: { stock: n } });
  const pedidoDe = (token: string) => db.order.findUniqueOrThrow({ where: { publicToken: token } });
  const cancelar = async (token: string) => {
    const { id } = await pedidoDe(token);
    await cambiarEstado(duenio, id, { toStatus: "CANCELLED", expectedStatus: "PENDING", cancelReason: "OTHER" });
  };
  const cupon = (extra: Record<string, unknown> = {}) => crearCupon(duenio, CuponNuevo.parse({ code: `T${randomUUID().slice(0, 8)}`, kind: "PERCENT", value: 10, ...extra }));
  const usos = async (id: string) => (await db.coupon.findUniqueOrThrow({ where: { id } })).usedCount;

  async function limpiar() {
    const creados = await db.order.findMany({ where: { businessId: A.id, customerPhone: { startsWith: "+54938155521" } }, select: { id: true } });
    await borrarPedidos(creados.map((o) => o.id));
    await db.coupon.deleteMany({ where: { businessId: A.id } });
    await db.deliveryZone.deleteMany({ where: { businessId: A.id } });
    await ponerStock(null);
  }

  beforeAll(async () => {
    A = await negocioSeed("la-esquina");
    [duenio, personal] = await Promise.all([sesionDe("la-esquina", "OWNER"), sesionDe("la-esquina", "STAFF")]);
    gaseosa = await db.product.findFirstOrThrow({ where: { businessId: A.id, name: "Gaseosa 1,5 L" } });
    await db.business.update({ where: { id: A.id }, data: { acceptingOrders: true, autoConfirm: false, minOrderCents: 0, deliveryEnabled: true } });
  });
  beforeEach(limpiar);
  afterAll(async () => {
    await limpiar();
    const { acceptingOrders, autoConfirm, minOrderCents, deliveryEnabled, deliveryFeeCents } = A;
    await db.business.update({ where: { id: A.id }, data: { acceptingOrders, autoConfirm, minOrderCents, deliveryEnabled, deliveryFeeCents } });
    await db.auditLog.deleteMany({ where: { businessId: A.id, OR: [{ entityType: "coupon" }, { entityId: gaseosa.id }, { action: "settings.delivery_payments_updated" }, { action: "menu.imported" }] } });
    await db.$disconnect();
  });

  describe("stock", () => {
    it("cada pedido descuenta, y con dos a la vez por lo último entra uno solo", async () => {
      await ponerStock(3);
      const r = await Promise.allSettled([crear(), crear()]);
      expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(r.find((x) => x.status === "rejected")).toMatchObject({ reason: { code: "MENU_CHANGED", details: [{ productId: gaseosa.id, change: "STOCK", available: 1 }] } });
      expect(await stock()).toBe(1);
    });

    it("el mismo envío repetido no descuenta dos veces, aunque se lleve la última unidad", async () => {
      await ponerStock(2);
      const d = datos();
      const [a, b] = await Promise.all([crear(d), crear(d)]);
      expect(a.pedido.token).toBe(b.pedido.token);
      expect(await stock()).toBe(0);
      await expect(crear()).rejects.toMatchObject({ code: "MENU_CHANGED", details: [{ change: "SOLD_OUT" }] });
    });

    it("cancelar devuelve lo descontado, y nada si el producto no se controlaba al pedir", async () => {
      await ponerStock(5);
      const uno = (await crear()).pedido.token;
      expect(await stock()).toBe(3);
      await cancelar(uno);
      expect(await stock()).toBe(5);

      await ponerStock(null);
      const otro = (await crear()).pedido.token;
      await ponerStock(10);
      await cancelar(otro);
      expect(await stock()).toBe(10);
    });

    it("el personal ajusta cuánto queda; un producto de otro local no se toca", async () => {
      expect(await cambiarDisponibilidad(personal, gaseosa.id, { stock: 7 })).toMatchObject({ stock: 7 });
      await expect(cambiarDisponibilidad(await sesionDe("don-pepe", "OWNER"), gaseosa.id, { stock: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("editar sin mandar el stock no lo pisa, y un pedido no traba la edición", async () => {
      await ponerStock(5);
      const { updatedAt } = await db.product.findUniqueOrThrow({ where: { id: gaseosa.id } });
      await crear();
      const p = await editarProducto(duenio, gaseosa.id, { name: "Gaseosa 1,5 L", expectedUpdatedAt: updatedAt.toISOString() });
      expect(p.stock).toBe(3);
    });

    it("la importación reemplaza el stock solo si la lista lo trae", async () => {
      const { priceCents } = gaseosa;
      const fila = (s: number | null) => ({ fila: 2, name: "Gaseosa 1,5 L", precioCents: priceCents, category: null, code: null, description: null, saleUnit: null, stock: s });
      await ponerStock(5);
      expect(await importarProductos(duenio, { filas: [fila(null)], soloRevisar: false })).toMatchObject({ sinCambios: 1, conStock: 0 });
      expect(await importarProductos(duenio, { filas: [fila(24)], soloRevisar: false })).toMatchObject({ actualizados: 1, conStock: 1 });
      expect(await stock()).toBe(24);
    });
  });

  describe("cupones", () => {
    it("descuenta de los productos y no del envío, y cancelar devuelve el uso", async () => {
      const c = await cupon({ maxUses: 1 });
      const { pedido } = await crear(datos({ couponCode: c.code, fulfillment: "DELIVERY", address: { neighborhood: "Centro", street: "Mz 1" } }));
      const subtotal = 2 * gaseosa.priceCents;
      const guardado = await pedidoDe(pedido.token);
      expect(guardado).toMatchObject({ couponCode: c.code, discountCents: Math.ceil(subtotal / 1000) * 100, totalCents: subtotal - guardado.discountCents + A.deliveryFeeCents });
      await expect(crear(datos({ couponCode: c.code }))).rejects.toMatchObject({ code: "COUPON_INVALID" });
      await cancelar(pedido.token);
      expect(await usos(c.id)).toBe(0);
    });

    it("con un solo uso, dos pedidos a la vez: entra uno y el otro no descuenta stock", async () => {
      await ponerStock(10);
      const c = await cupon({ maxUses: 1 });
      const r = await Promise.allSettled([crear(datos({ couponCode: c.code })), crear(datos({ couponCode: c.code }))]);
      expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(await usos(c.id)).toBe(1);
      expect(await stock()).toBe(8);
    });

    it("uno por persona, mínimo, vencido y apagado", async () => {
      const uno = await cupon({ oncePerCustomer: true });
      const customer = { name: "Repite", phone: "381 555 2199" };
      await crear(datos({ couponCode: uno.code, customer }));
      await expect(crear(datos({ couponCode: uno.code, customer }))).rejects.toMatchObject({ code: "COUPON_INVALID" });

      const consultar = (code: string, subtotalCents = 1_000_000) => consultarCupon({ slug: "la-esquina", code, subtotalCents, ip: null, ahora: ABIERTO });
      const minimo = await cupon({ minOrderCents: 2_000_000 });
      await expect(consultar(minimo.code)).rejects.toMatchObject({ code: "COUPON_INVALID" });
      expect(await consultar(minimo.code, 2_000_000)).toMatchObject({ code: minimo.code, value: 10 });
      await expect(consultar((await cupon({ expiresOn: "2026-10-20" })).code)).rejects.toMatchObject({ message: "Ese cupón ya venció." });
      expect(await consultar((await cupon({ expiresOn: "2026-10-21" })).code)).toBeTruthy(); // el último día todavía sirve
      await activarCupon(duenio, minimo.id, false);
      await expect(consultar(minimo.code, 2_000_000)).rejects.toMatchObject({ code: "COUPON_INVALID" });
    });

    it("los maneja el encargado, no se repite el código y otro local no los ve", async () => {
      const c = await cupon();
      await expect(listarCupones(personal)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(cupon({ code: c.code })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      const ajeno = await sesionDe("don-pepe", "OWNER");
      await expect(archivarCupon(ajeno, c.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await archivarCupon(duenio, c.id);
      await cupon({ code: c.code }); // al borrarlo, el código queda libre
    });
  });

  describe("envío por barrio", () => {
    const envio = (deliveryZones: { id?: string; name: string; feeCents: number }[]) => ({
      deliveryEnabled: true, deliveryFeeCents: 150_000, deliveryZones, minOrderCents: 0, acceptCash: true, acceptTransfer: A.acceptTransfer,
      transferAlias: A.transferAlias, transferHolder: A.transferHolder, autoConfirm: false, pendingAlertMinutes: A.pendingAlertMinutes,
    });
    const listar = () => db.deliveryZone.findMany({ where: { businessId: A.id }, orderBy: { position: "asc" } });

    it("cobra el del barrio, guarda su nombre y rechaza los que no están", async () => {
      await guardarAjustes(duenio, { envioYPagos: envio([{ name: "Villa Luján", feeCents: 220_000 }, { name: "Centro", feeCents: 0 }]) });
      const a = (neighborhood: string) => datos({ fulfillment: "DELIVERY", address: { neighborhood, street: "Mz 1" } });
      const { pedido } = await crear(a("villa lujan"));
      expect(await pedidoDe(pedido.token)).toMatchObject({ deliveryFeeCents: 220_000, addressNeighborhood: "Villa Luján" });
      await expect(crear(a("Otro"))).rejects.toMatchObject({ code: "VALIDATION_ERROR", fields: { "address.neighborhood": expect.any(String) } });
    });

    it("editar la lista conserva los ids, y no acepta el de otro local", async () => {
      await guardarAjustes(duenio, { envioYPagos: envio([{ name: "Uno", feeCents: 1 }, { name: "Dos", feeCents: 2 }]) });
      const [uno, dos] = await listar();
      // Intercambiar los nombres no tiene que chocar con el índice único.
      await guardarAjustes(duenio, { envioYPagos: envio([{ id: dos.id, name: "Uno", feeCents: 5 }, { id: uno.id, name: "Dos", feeCents: 6 }, { name: "Tres", feeCents: 7 }]) });
      expect((await listar()).map((z) => [z.id === dos.id, z.name, z.feeCents]).slice(0, 2)).toEqual([[true, "Uno", 5], [false, "Dos", 6]]);
      const ajeno = await sesionDe("don-pepe", "OWNER");
      const B = await negocioSeed("don-pepe");
      const deB = { deliveryEnabled: B.deliveryEnabled, deliveryFeeCents: B.deliveryFeeCents, minOrderCents: B.minOrderCents, acceptCash: B.acceptCash, acceptTransfer: B.acceptTransfer, transferAlias: B.transferAlias, transferHolder: B.transferHolder, autoConfirm: B.autoConfirm, pendingAlertMinutes: B.pendingAlertMinutes };
      await guardarAjustes(ajeno, { envioYPagos: { ...deB, deliveryZones: [{ id: uno.id, name: "Robada", feeCents: 9 }] } }).catch(() => {});
      await db.deliveryZone.deleteMany({ where: { businessId: B.id } });
      expect((await listar()).map((z) => z.name)).toEqual(["Uno", "Dos", "Tres"]);
    });
  });
});
