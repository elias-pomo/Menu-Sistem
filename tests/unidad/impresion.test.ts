import { describe, expect, it } from "vitest";
import { aAscii, columnas, comandaEscPos, COLUMNAS, partir, type PedidoParaTicket } from "@/modulos/impresion/escpos";
import { porImprimir } from "@/modulos/impresion/pendientes";

const pedido: PedidoParaTicket = {
  code: "K7P2",
  source: "WHATSAPP",
  createdAt: "2026-12-29T23:05:00.000Z",
  fulfillment: "DELIVERY",
  items: [
    { id: "1", name: "Ñoquis con salsa de jamón y champiñones extra grandes", quantity: 2, saleUnit: "UNIT", note: "sin sal", lineTotalCents: 2_500_000, options: [{ name: "Porción doble", kind: "CHOICE" }] },
    { id: "2", name: "Queso", quantity: 5, saleUnit: "WEIGHT", note: null, lineTotalCents: 300_000, options: [] },
  ],
  note: "Tocar timbre",
  discountCents: 0,
  couponCode: null,
  deliveryFeeCents: 150_000,
  totalCents: 2_950_000,
  paymentMethod: "CASH",
  cashChangeForCents: 3_000_000,
  paidAt: null,
  customerName: "María Núñez",
  customerPhone: "+5493815551234",
  address: { street: "Mz 5, casa 12", number: "", neighborhood: "Villa Luján", unit: null, reference: "portón negro", location: null },
};

/** Los renglones de texto, sin los comandos de la impresora. */
const renglones = (bytes: Uint8Array) =>
  String.fromCharCode(...bytes)
    .replace(/\x1b[aEd!][\s\S]|\x1b@|\x1d![\s\S]|\x1dV[\s\S]{2}/g, "")
    .split("\n");

describe("comanda para impresora térmica", () => {
  it("pasa el texto a lo que cualquier térmica imprime", () => {
    expect(aAscii("Ñoquis “al dente” – ½ porción $\u00a01.500 😀")).toBe('Noquis "al dente" - 1/2 porcion $ 1.500 ');
  });

  it("parte en renglones sin cortar palabras", () => {
    expect(partir("pan con queso", 8)).toEqual(["pan con", "queso"]);
    expect(partir("supercalifragilistico", 10)).toEqual(["supercalif", "ragilistic", "o"]);
    expect(columnas("Total", "$ 10", 12)).toEqual(["Total   $ 10"]);
  });

  it.each([58, 80] as const)("en papel de %i mm ningún renglón se pasa del ancho y termina cortando", (papel) => {
    const bytes = comandaEscPos(pedido, "Bauty Burger", papel);
    for (const r of renglones(bytes)) expect(r.length).toBeLessThanOrEqual(COLUMNAS[papel]);
    expect([...bytes.slice(0, 2)]).toEqual([0x1b, 0x40]);
    expect([...bytes.slice(-4)]).toEqual([0x1d, 0x56, 66, 0]);
    expect(Math.max(...bytes)).toBeLessThan(0x80);
  });

  it("lleva todo lo que necesitan la cocina y el reparto", () => {
    const texto = renglones(comandaEscPos(pedido, "Bauty Burger", 80)).join("\n");
    for (const parte of ["Bauty Burger", "K7P2", "DELIVERY", "29/12, 20:05 - WhatsApp", "2 Noquis con salsa", "Porcion doble", "Nota: sin sal", "250 g Queso", "Tocar timbre", "Envio", "$ 29.500", "paga con $ 30.000", "Maria Nunez", "+5493815551234", "Villa Lujan, Mz 5, casa 12 (porton negro)"]) {
      expect(texto).toContain(parte);
    }
  });
});

describe("qué falta imprimir", () => {
  const p = (id: string, status: "PENDING" | "CONFIRMED" | "PREPARING" | "READY" | "CANCELLED", confirmedAt: string | null = null) => ({ id, status, confirmedAt });
  it("solo lo confirmado que sigue en la cocina y no se imprimió acá, del más viejo al más nuevo", () => {
    const lista = [p("a", "PENDING"), p("b", "CONFIRMED", "2026-12-29T21:10:00Z"), p("c", "PREPARING", "2026-12-29T21:05:00Z"), p("d", "READY", "2026-12-29T21:00:00Z"), p("e", "CANCELLED"), p("f", "CONFIRMED", "2026-12-29T21:01:00Z")];
    expect(porImprimir(lista, new Set(["f"])).map((x) => x.id)).toEqual(["c", "b"]);
  });
});
