"use client";

import { leerTextoSeparado } from "@/modulos/menu/planilla";

/**
 * Lee una planilla elegida por el usuario, en el navegador: .xlsx (la primera hoja) o .csv. Un .xlsx
 * es un zip con XML; alcanza con los textos compartidos y la hoja, sin una librería de Excel.
 */

const MAX_BYTES = 5 * 1024 * 1024;

export class ErrorArchivo extends Error {}

export async function leerArchivo(archivo: File): Promise<string[][]> {
  if (archivo.size > MAX_BYTES) throw new ErrorArchivo("El archivo pesa más de 5 MB.");
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return leerXlsx(bytes);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new ErrorArchivo("Es un Excel viejo (.xls). Abrilo y guardalo como .xlsx o CSV.");
  return leerTextoSeparado(decodificar(bytes));
}

/** Excel en Windows guarda los CSV en ANSI: si no es UTF-8 válido, se lee así. */
function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

async function leerXlsx(bytes: Uint8Array): Promise<string[][]> {
  const { unzipSync, strFromU8 } = await import("fflate");
  let archivos: Record<string, Uint8Array>;
  try {
    archivos = unzipSync(bytes, {
      // Solo lo que hace falta, y con tope: un zip puede expandirse a un tamaño enorme.
      filter: (f) => /^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(f.name) && f.originalSize < 60 * 1024 * 1024,
    });
  } catch {
    throw new ErrorArchivo("No pudimos abrir el archivo. Probá guardarlo de nuevo como .xlsx o CSV.");
  }
  const xml = (nombre: string) => (archivos[nombre] ? new DOMParser().parseFromString(strFromU8(archivos[nombre]), "application/xml") : null);

  const hoja = xml(primeraHoja(xml("xl/workbook.xml"), xml("xl/_rels/workbook.xml.rels")) ?? "") ?? xml("xl/worksheets/sheet1.xml");
  if (!hoja) throw new ErrorArchivo("El archivo no parece una planilla de Excel.");
  const textoDe = (nodo: Element) =>
    Array.from(nodo.getElementsByTagName("t"))
      .filter((t) => t.parentElement?.tagName !== "rPh")
      .map((t) => t.textContent ?? "")
      .join("");
  const compartidos = Array.from(xml("xl/sharedStrings.xml")?.getElementsByTagName("si") ?? []).map(textoDe);

  const tabla: string[][] = [];
  for (const fila of Array.from(hoja.getElementsByTagName("row"))) {
    const numero = Number(fila.getAttribute("r")) || tabla.length + 1;
    const valores: string[] = [];
    for (const c of Array.from(fila.getElementsByTagName("c"))) {
      const columna = indiceColumna(c.getAttribute("r")) ?? valores.length;
      const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const tipo = c.getAttribute("t");
      valores[columna] = tipo === "s" ? (compartidos[Number(v)] ?? "") : tipo === "inlineStr" ? textoDe(c) : tipo === "str" ? v : numeroComoTexto(v);
    }
    // Las filas vacías no vienen en el XML: se respeta la numeración de la planilla.
    if (numero <= 20_000) tabla[numero - 1] = Array.from(valores, (x) => x ?? "");
  }
  return Array.from(tabla, (f) => f ?? []);
}

/** Números con coma decimal y hasta 2 decimales; los códigos largos quedan enteros. */
function numeroComoTexto(v: string): string {
  const n = Number(v);
  if (!v || !Number.isFinite(n)) return v;
  if (Number.isInteger(n)) return n.toLocaleString("fullwide", { useGrouping: false });
  return n.toFixed(2).replace(".", ",");
}

/** "C12" → 2. */
function indiceColumna(referencia: string | null): number | null {
  const letras = /^[A-Z]+/.exec(referencia ?? "")?.[0];
  if (!letras) return null;
  return [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
}

/** Archivo de la primera hoja según el libro (no siempre es sheet1.xml). */
function primeraHoja(libro: Document | null, relaciones: Document | null): string | null {
  const id = libro?.getElementsByTagName("sheet")[0]?.getAttribute("r:id");
  const destino = Array.from(relaciones?.getElementsByTagName("Relationship") ?? [])
    .find((r) => r.getAttribute("Id") === id)
    ?.getAttribute("Target");
  return destino ? (destino.startsWith("/") ? destino.slice(1) : `xl/${destino}`) : null;
}
