import { formatearPesos } from "@/lib/dinero";
import type { PedidoPanel } from "@/modulos/pedidos";
import { lineaDireccion } from "@/modulos/pedidos/direccion";
import { ETIQUETA_ORIGEN } from "@/modulos/pedidos/origen";
import { textoCantidad } from "@/modulos/pedidos/peso";

/**
 * La comanda en ESC/POS, el idioma de las impresoras térmicas. Archivo puro. Sale sin acentos ni eñes a
 * propósito: cada marca trae otra tabla de caracteres y, sin saber cuál, imprimen cualquier cosa.
 */

export type Papel = 58 | 80;
/** Letras por renglón con la fuente normal. */
export const COLUMNAS: Record<Papel, number> = { 58: 32, 80: 48 };

export type PedidoParaTicket = Pick<
  PedidoPanel,
  | "code" | "source" | "createdAt" | "fulfillment" | "items" | "note" | "discountCents" | "couponCode" | "deliveryFeeCents" | "totalCents"
  | "paymentMethod" | "cashChangeForCents" | "paidAt" | "customerName" | "customerPhone" | "address"
>;

const ESC = 0x1b;
const GS = 0x1d;

export const aAscii = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/[−–—]/g, "-")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/½/g, "1/2")
    .replace(/[^\x20-\x7e]/g, "");

/** Parte en renglones sin cortar palabras, salvo las que no entran enteras. */
export function partir(texto: string, ancho: number): string[] {
  const renglones: string[] = [];
  let actual = "";
  for (let palabra of aAscii(texto).split(/\s+/).filter(Boolean)) {
    if (actual && actual.length + 1 + palabra.length <= ancho) {
      actual += ` ${palabra}`;
      continue;
    }
    if (actual) renglones.push(actual);
    while (palabra.length > ancho) {
      renglones.push(palabra.slice(0, ancho));
      palabra = palabra.slice(ancho);
    }
    actual = palabra;
  }
  if (actual) renglones.push(actual);
  return renglones;
}

/** Texto a la izquierda e importe a la derecha, en el primer renglón. */
export function columnas(izquierda: string, derecha: string, ancho: number): string[] {
  const importe = aAscii(derecha);
  const [primero = "", ...resto] = partir(izquierda, ancho - importe.length - 1);
  return [primero.padEnd(ancho - importe.length) + importe, ...resto];
}

const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

export function comandaEscPos(p: PedidoParaTicket, local: string, papel: Papel): Uint8Array<ArrayBuffer> {
  const ancho = COLUMNAS[papel];
  const bytes: number[] = [ESC, 0x40]; // arranca de cero
  const texto = (renglon: string) => {
    for (const c of renglon) bytes.push(c.charCodeAt(0));
    bytes.push(0x0a);
  };
  const parrafo = (t: string, sangria = 0) => partir(t, ancho - sangria).forEach((r) => texto(" ".repeat(sangria) + r));
  const centrado = (si: boolean) => bytes.push(ESC, 0x61, si ? 1 : 0);
  const negrita = (si: boolean) => bytes.push(ESC, 0x45, si ? 1 : 0);
  /** 0x11: doble de ancho y de alto; 0x01: solo de alto. */
  const tamano = (n: number) => bytes.push(GS, 0x21, n);
  const linea = () => texto("-".repeat(ancho));

  centrado(true);
  parrafo(local);
  negrita(true);
  tamano(0x11);
  texto(aAscii(p.code));
  tamano(0x01);
  texto(p.fulfillment === "DELIVERY" ? "DELIVERY" : "RETIRA EN EL LOCAL");
  tamano(0);
  negrita(false);
  texto(aAscii(`${fechaHora(p.createdAt)}${p.source === "WEB" ? "" : ` - ${ETIQUETA_ORIGEN[p.source]}`}`));
  centrado(false);
  linea();

  for (const i of p.items) {
    negrita(true);
    tamano(0x01);
    columnas(`${textoCantidad(i.quantity, i.saleUnit)} ${i.name}`, formatearPesos(i.lineTotalCents), ancho).forEach(texto);
    tamano(0);
    negrita(false);
    i.options.forEach((o) => parrafo(o.name, 3));
    if (i.note) parrafo(`Nota: ${i.note}`, 3);
  }
  linea();
  if (p.note) {
    negrita(true);
    parrafo(`Aclaracion: ${p.note}`);
    negrita(false);
    linea();
  }
  if (p.discountCents > 0) columnas(`Cupon ${p.couponCode ?? ""}`, `-${formatearPesos(p.discountCents)}`, ancho).forEach(texto);
  if (p.deliveryFeeCents > 0) columnas("Envio", formatearPesos(p.deliveryFeeCents), ancho).forEach(texto);
  negrita(true);
  tamano(0x01);
  columnas("TOTAL", formatearPesos(p.totalCents), ancho).forEach(texto);
  tamano(0);
  negrita(false);
  parrafo(
    `${p.paymentMethod === "CASH" ? "Efectivo" : "Transferencia"}${p.cashChangeForCents ? `, paga con ${formatearPesos(p.cashChangeForCents)}` : ""}${p.paidAt ? " - COBRADO" : ""}`,
  );
  linea();
  negrita(true);
  parrafo(p.customerName ?? "Datos anonimizados");
  negrita(false);
  if (p.customerPhone) parrafo(p.customerPhone);
  if (p.fulfillment === "DELIVERY" && p.address) parrafo(`${p.address.neighborhood}, ${lineaDireccion(p.address)}${p.address.reference ? ` (${p.address.reference})` : ""}`);
  centrado(true);
  parrafo("No es un comprobante fiscal.");
  // Avanza hasta la cuchilla y corta; las que no cortan, solo avanzan.
  bytes.push(ESC, 0x64, 3, GS, 0x56, 66, 0);
  return new Uint8Array(bytes);
}
