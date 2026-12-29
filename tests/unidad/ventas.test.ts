import { describe, expect, it } from "vitest";
import { evaluarCarrito } from "@/componentes/menu/carrito";
import { descuentoDe, normalizarCodigo } from "@/modulos/cupones/calculo";
import { CuponNuevo } from "@/modulos/cupones/esquemas";
import { EnvioYPagos } from "@/modulos/ajustes/esquemas";
import { leerTabla, leerTextoSeparado } from "@/modulos/menu/planilla";
import type { MenuPublico, ProductoPublico } from "@/modulos/menu/tipos";
import { barrioDeEntrega, buscarZona, textoEnvio } from "@/modulos/pedidos/envio";
import { escribirStock, leerStock } from "@/modulos/pedidos/peso";

/** Envío por barrio, cupones y stock: las cuentas que comparten el navegador y el servidor. */

const zonas = [
  { id: "a", name: "Villa Luján", feeCents: 150_000 },
  { id: "b", name: "Centro", feeCents: 0 },
];

describe("envío por barrio", () => {
  it("encuentra el barrio sin importar acentos, mayúsculas ni espacios", () => {
    expect(buscarZona(zonas, { neighborhood: "  villa   LUJAN " })?.id).toBe("a");
    expect(buscarZona(zonas, { neighborhood: "Villa" })).toBeNull();
    expect(buscarZona(zonas, { neighborhood: "" })).toBeNull();
    // Un id que ya no existe no cae en el nombre: el local pudo haber sacado la zona.
    expect(buscarZona(zonas, { zoneId: "z", neighborhood: "Centro" })).toBeNull();
  });
  it("con una sola zona, es la cobertura y vale el barrio que escribió el cliente", () => {
    const una = [zonas[0]];
    expect(buscarZona(una, { neighborhood: "El Palomar" })?.id).toBe("a");
    expect(buscarZona(una, { zoneId: "z", neighborhood: "El Palomar" })).toBeNull();
    expect(barrioDeEntrega(una, una[0], "El Palomar")).toBe("El Palomar");
    expect(barrioDeEntrega(zonas, zonas[1], "centro")).toBe("Centro");
  });
  it("resume el costo según la lista", () => {
    const limpio = (t: string) => t.replace(/\s/g, " ");
    expect(limpio(textoEnvio({ deliveryFeeCents: 100_000, deliveryZones: [] }))).toBe("Envío $ 1.000");
    expect(textoEnvio({ deliveryFeeCents: 100_000, deliveryZones: zonas })).toBe("Envío según tu barrio");
    expect(limpio(textoEnvio({ deliveryFeeCents: 0, deliveryZones: [zonas[0], { id: "c", name: "Sur", feeCents: 300_000 }] }))).toBe("Envío desde $ 1.500");
  });
  it("no deja cargar dos veces el mismo barrio", () => {
    const base = { deliveryEnabled: true, deliveryFeeCents: 0, minOrderCents: 0, acceptCash: true, acceptTransfer: false, transferAlias: null, transferHolder: null, autoConfirm: false, pendingAlertMinutes: 10 };
    const r = EnvioYPagos.safeParse({ ...base, deliveryZones: [{ name: "Centro", feeCents: 1 }, { name: "CENTRO ", feeCents: 2 }] });
    expect(r.error?.issues.map((i) => i.path.join("."))).toEqual(["deliveryZones.1.name"]);
  });
});

describe("cupones", () => {
  it("descuenta sin pasarse del subtotal y redondea a pesos a favor del cliente", () => {
    expect(descuentoDe({ kind: "PERCENT", value: 10 }, 1_000_000)).toBe(100_000);
    expect(descuentoDe({ kind: "PERCENT", value: 15 }, 99_900)).toBe(15_000);
    expect(descuentoDe({ kind: "PERCENT", value: 100 }, 99_950)).toBe(99_950);
    expect(descuentoDe({ kind: "AMOUNT", value: 500_000 }, 300_000)).toBe(300_000);
  });
  it("normaliza el código y valida el porcentaje", () => {
    expect(normalizarCodigo(" hola 10 ")).toBe("HOLA10");
    const base = { code: "hola10", kind: "PERCENT", value: 10 };
    expect(CuponNuevo.parse(base)).toMatchObject({ code: "HOLA10", minOrderCents: 0, maxUses: null, expiresOn: null });
    for (const mal of [{ value: 101 }, { value: 0 }, { code: "ñandú" }, { code: "AB" }]) expect(CuponNuevo.safeParse({ ...base, ...mal }).success).toBe(false);
  });
});

describe("stock", () => {
  it("lee unidades enteras y kilos con coma", () => {
    expect(leerStock("12", "UNIT")).toBe(12);
    expect(leerStock("1,5", "UNIT")).toBeNull();
    expect(leerStock("2,5", "WEIGHT")).toBe(50);
    expect(leerStock("0,3", "WEIGHT")).toBe(6);
    for (const mal of ["", "-1", "doce", "99999999"]) expect(leerStock(mal, "UNIT")).toBeNull();
    expect(escribirStock(50, "WEIGHT")).toBe("2,5");
  });
  it("la planilla trae el stock si hay una columna, y lo ignora si no", () => {
    const leer = (t: string) => {
      const r = leerTabla(leerTextoSeparado(t));
      return r.ok ? r.filas.map((f) => f.stock) : r.mensaje;
    };
    expect(leer("Producto\tPrecio\tStock\nA\t100\t12\nB\t100\t-3\nC\t100\t\nD\t100\t1.250\nE\t100\t2,5")).toEqual([12, 0, null, 1250, 2.5]);
    expect(leer("Producto\tPrecio\nA\t100")).toEqual([null]);
  });

  const producto = (extra: Partial<ProductoPublico>): ProductoPublico => ({ id: "p", name: "Alfajor", description: null, priceCents: 100_000, saleUnit: "UNIT", code: null, imageUrl: null, tags: [], isSoldOut: false, stock: null, groups: [], ...extra });
  const menu = (p: ProductoPublico) => ({ business: { minOrderCents: 0, deliveryFeeCents: 0, deliveryZones: [] }, categories: [{ id: "c", name: "C", imageUrl: null, products: [p] }] }) as unknown as MenuPublico;
  const carrito = (quantity: number) => ({ menuVersion: 1, items: [{ key: "l", productId: "p", quantity, optionIds: [], note: null, unitCents: 100_000, name: "Alfajor" }] }) as unknown as Parameters<typeof evaluarCarrito>[1];

  it("el carrito avisa si pide más de lo que queda", () => {
    const linea = (stock: number | null, cantidad: number) => evaluarCarrito(menu(producto({ stock })), carrito(cantidad)).lineas[0];
    expect(linea(3, 5)).toMatchObject({ maximo: 3, excede: "Quedan 3" });
    expect(linea(3, 3)).toMatchObject({ excede: null });
    expect(linea(null, 5)).toMatchObject({ excede: null });
  });
});
