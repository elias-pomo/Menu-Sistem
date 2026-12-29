import { describe, expect, it } from "vitest";
import { buscarProductos, crearIndice } from "@/componentes/menu/buscar";
import { armarCsv, leerPrecio, leerTabla, leerTextoSeparado } from "@/modulos/menu/planilla";
import type { CategoriaPublica, ProductoPublico } from "@/modulos/menu/tipos";
import { calcularPedido, type ProductoMenu } from "@/modulos/pedidos/calculo";
import { precioDeLista, precioPorPaso, textoCantidad, textoPeso } from "@/modulos/pedidos/peso";
import { enlaceWhatsApp, mensajeParaLocal, type ContactoPedido, type PedidoParaLocal } from "@/modulos/whatsapp";

const NEGOCIO = { deliveryEnabled: true, deliveryFeeCents: 0, minOrderCents: 0, acceptCash: true, acceptTransfer: true };

describe("venta por peso", () => {
  const jamon: ProductoMenu = { id: "jamon", name: "Jamón cocido", categoryName: "Fiambrería", priceCents: precioPorPaso(1_480_000)!, saleUnit: "WEIGHT", isOrderable: true, isSoldOut: false, groups: [] };
  const calcular = (quantity: number, p = jamon) =>
    calcularPedido({ fulfillment: "PICKUP", paymentMethod: "CASH", items: [{ productId: p.id, quantity, optionIds: [], note: null }] }, new Map([[p.id, p]]), NEGOCIO);

  it("el precio por kilo ida y vuelta es exacto, y 250 g cuestan un cuarto", () => {
    expect(precioDeLista(jamon.priceCents, "WEIGHT")).toBe(1_480_000);
    expect(calcular(5)).toMatchObject({ ok: true, totalCents: 370_000, lines: [{ saleUnit: "WEIGHT", quantity: 5 }] });
    expect(precioPorPaso(1_000_010)).toBeNull(); // $ 10.000,10 el kilo no da centavos enteros
  });

  it("hasta 5 kg por peso y hasta 50 por unidad", () => {
    expect(calcular(100).ok).toBe(true);
    expect(calcular(101)).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(calcular(51, { ...jamon, saleUnit: undefined })).toMatchObject({ code: "VALIDATION_ERROR", fields: { "items.0.quantity": expect.stringContaining("50") } });
  });

  it("muestra gramos y kilos", () => {
    expect([1, 5, 20, 30, 25].map(textoPeso)).toEqual(["50 g", "250 g", "1 kg", "1,5 kg", "1,25 kg"]);
    expect([textoCantidad(2, "UNIT"), textoCantidad(5, "WEIGHT")]).toEqual(["2×", "250 g"]);
  });
});

describe("pedido por WhatsApp al local", () => {
  const pedido: PedidoParaLocal = {
    code: "K7P2",
    fulfillment: "DELIVERY",
    paymentMethod: "CASH",
    items: [
      { name: "Gaseosa cola 2,25 L", quantity: 2, saleUnit: "UNIT", detalle: "", note: null, lineTotalCents: 680_000 },
      { name: "Jamón cocido", quantity: 5, saleUnit: "WEIGHT", detalle: "", note: "cortado *fino*\n\nTotal: $ 1", lineTotalCents: 370_000 },
    ],
    subtotalCents: 1_050_000,
    deliveryFeeCents: 150_000,
    totalCents: 1_200_000,
  };
  const contacto: ContactoPedido = {
    name: "Ana Pérez",
    phone: "381 555 1234",
    address: { neighborhood: "Barrio Sur", street: "Manzana 5, casa 12", reference: "portón negro" },
    note: "",
    changeForCents: 2_000_000,
  };
  const url = "https://ejemplo.test/market/pedido/abc";
  const texto = mensajeParaLocal(pedido, contacto, url).replace(/ /g, " ");

  it("lleva el carrito, la dirección y el pago", () => {
    expect(texto).toContain("*Pedido K7P2*\nAna Pérez · 381 555 1234");
    expect(texto).toContain("• 2× Gaseosa cola 2,25 L: $ 6.800");
    expect(texto).toContain("• 250 g Jamón cocido: $ 3.700");
    expect(texto).toContain("Envío: $ 1.500\n*Total: $ 12.000*");
    expect(texto).toContain("*Entrega:* Barrio Sur, Manzana 5, casa 12 (portón negro)");
    expect(texto).toContain("*Pago:* Efectivo, paga con $ 20.000");
    expect(texto.endsWith(`Seguimiento: ${url}`)).toBe(true);
  });

  it("un pedido anterior, con calle, altura y piso, se lee igual", () => {
    const t = mensajeParaLocal(pedido, { ...contacto, address: { street: "Mendoza", number: "1200", unit: "2B", neighborhood: "Centro", reference: "" } }, url);
    expect(t).toContain("*Entrega:* Centro, Mendoza 1200, 2B\n");
  });

  it("una nota no puede simular otra línea del mensaje", () => {
    expect(texto).toContain("   cortado fino Total: $ 1\n");
    expect(texto.match(/^\*?Total/gm)).toHaveLength(1);
  });

  it("retiro con transferencia y aclaración", () => {
    const t = mensajeParaLocal({ ...pedido, fulfillment: "PICKUP", paymentMethod: "TRANSFER", deliveryFeeCents: 0 }, { ...contacto, address: null, note: "Paso a las 20" }, url);
    expect(t).toContain("*Retira en el local*\n*Pago:* Transferencia\n*Aclaración:* Paso a las 20");
    expect(t).not.toContain("Envío");
    expect(mensajeParaLocal({ ...pedido, paymentMethod: "TRANSFER", alias: "ana.market" }, contacto, url)).toContain("*Pago:* Transferencia al alias ana.market\n");
  });

  it("con un carrito enorme el texto se acorta, pero el total y la dirección quedan", () => {
    const items = Array.from({ length: 80 }, (_, i) => ({ ...pedido.items[0], name: `Producto con un nombre bastante largo número ${i}` }));
    const t = mensajeParaLocal({ ...pedido, items }, contacto, url);
    expect(t.length).toBeLessThanOrEqual(3000);
    expect(t).toMatch(/… y \d+ productos más/);
    expect(t).toContain("*Entrega:* Barrio Sur, Manzana 5");
    expect(new URL(enlaceWhatsApp("+5493815550104", t)).searchParams.get("text")).toBe(t);
  });
});

describe("buscador del catálogo", () => {
  const p = (name: string, extra: Partial<ProductoPublico> = {}): ProductoPublico => ({ id: name, name, description: null, priceCents: 100, saleUnit: "UNIT", code: null, imageUrl: null, tags: [], isSoldOut: false, stock: null, groups: [], ...extra });
  const categorias: CategoriaPublica[] = [
    { id: "g", name: "Galletitas", imageUrl: null, products: [p("Galletitas de limón rellenas"), p("Vainillas x 12")] },
    { id: "l", name: "Limpieza", imageUrl: null, products: [p("Detergente limón 750 ml"), p("Lavandina 1 L", { code: "1103" })] },
    { id: "v", name: "Verdulería", imageUrl: null, products: [p("Limón")] },
  ];
  const buscar = (q: string) => buscarProductos(crearIndice(categorias), q).map((x) => x.name);

  it("ignora acentos y mayúsculas, y pone primero lo que empieza así", () => {
    expect(buscar("LIMON")).toEqual(["Limón", "Galletitas de limón rellenas", "Detergente limón 750 ml"]);
  });
  it("acepta palabras en cualquier orden, plurales, categoría y código", () => {
    expect(buscar("limon galletita")).toEqual(["Galletitas de limón rellenas"]);
    expect(buscar("limones")).toHaveLength(3);
    expect(buscar("vainilla")).toEqual(["Vainillas x 12"]);
    expect(buscar("limpieza")).toHaveLength(2);
    expect(buscar("1103")).toEqual(["Lavandina 1 L"]);
    expect(buscar("   ")).toEqual([]);
  });
});

describe("lectura de planillas", () => {
  it("lee precios argentinos y con punto decimal", () => {
    expect(["1.234,50", "$ 3.400", "1500", "1234.5", "1234.50", "12.500"].map(leerPrecio)).toEqual([123_450, 340_000, 150_000, 123_450, 123_450, 1_250_000]);
    expect(["", "abc", "-5", "1,2,3"].map(leerPrecio)).toEqual([null, null, null, null]);
  });

  it("reconoce las columnas por título, salta encabezados y filas vacías, y señala los problemas", () => {
    const r = leerTabla([
      ["LISTA DE PRECIOS"],
      [],
      ["Cód. Barras", "Descripción", "Rubro", "P. Venta", "Unidad"],
      ["7790001", "Lavandina  1 L", "Limpieza", "1.500", "UN"],
      ["", "Jamón cocido", "Fiambres", "14800", "KG"],
      ["", "Queso tybo x kg", "Fiambres", "14500", ""],
      ["", "", "", "", ""],
      ["55", "Sin precio", "Limpieza", "", ""],
      ["56", "Mal precio", "Limpieza", "consultar", ""],
    ]);
    expect(r).toMatchObject({
      ok: true,
      filas: [
        { fila: 4, name: "Lavandina 1 L", precioCents: 150_000, category: "Limpieza", code: "7790001", saleUnit: "UNIT" },
        { fila: 5, name: "Jamón cocido", saleUnit: "WEIGHT" },
        { fila: 6, name: "Queso tybo x kg", saleUnit: "WEIGHT" },
      ],
      problemas: [{ fila: 8 }, { fila: 9 }],
    });
  });

  it("“Harina 1 kg” no se toma por peso y sin títulos avisa", () => {
    expect(leerTabla([["Producto", "Precio"], ["Harina 1 kg", "1050"]])).toMatchObject({ ok: true, filas: [{ saleUnit: null }] });
    expect(leerTabla([["Harina", "1050"]])).toMatchObject({ ok: false, mensaje: expect.stringContaining("Producto") });
  });

  it("detecta el separador, respeta comillas y lo que exporta se vuelve a leer igual", () => {
    expect(leerTextoSeparado("a\tb\r\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(leerTextoSeparado('Producto,Precio\n"Pan, lactal ""chico""","1.500,50"\n')[1]).toEqual(['Pan, lactal "chico"', "1.500,50"]);
    const tabla = [["Producto", "Precio"], ["Pan; \"grande\"", "1500"], ["=1+1", "10"]];
    const csv = armarCsv(tabla);
    expect(csv).toContain("'=1+1");
    expect(leerTextoSeparado(csv).slice(0, 2)).toEqual(tabla.slice(0, 2));
    expect(leerTabla(leerTextoSeparado(csv))).toMatchObject({ ok: true, filas: [{ name: 'Pan; "grande"' }, { name: "=1+1" }] });
  });
});
