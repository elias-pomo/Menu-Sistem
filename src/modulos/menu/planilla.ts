import { pesosACentavos } from "@/lib/dinero";
import { MAXIMO_STOCK, type UnidadVenta } from "@/modulos/pedidos/peso";

/**
 * Lectura de una lista de productos exportada de un sistema de caja o armada en Excel: reconoce las
 * columnas por su título y convierte cada fila. Archivo puro, sin zod: corre en el navegador y el
 * servidor vuelve a validar todo lo que recibe.
 */

export const MAX_FILAS_IMPORTACION = 1500;

export type FilaImportada = {
  /** Número de fila en la planilla (la primera es 1), para señalar los problemas. */
  fila: number;
  name: string;
  /** Tal como está en la lista: por unidad, o por kilo si va por peso. */
  precioCents: number;
  category: string | null;
  code: string | null;
  description: string | null;
  /** null = la planilla no lo dice: los nuevos van por unidad y los existentes no cambian. */
  saleUnit: UnidadVenta | null;
  /** Unidades o kilos que quedan. null = la planilla no lo dice y no cambia. */
  stock: number | null;
};

export type ProblemaFila = { fila: number; mensaje: string };
export type LecturaPlanilla = { ok: true; filas: FilaImportada[]; problemas: ProblemaFila[] } | { ok: false; mensaje: string };

type Columna = "name" | "precio" | "category" | "code" | "description" | "saleUnit" | "stock";

/** Títulos que se reconocen, sin acentos ni mayúsculas, en orden de preferencia. */
const TITULOS: Record<Columna, string[]> = {
  name: ["producto", "nombre", "articulo", "nombre del producto", "detalle", "item"],
  precio: ["precio", "precio de venta", "precio venta", "precio final", "pvp", "p. venta", "importe", "precio unitario"],
  category: ["categoria", "rubro", "seccion", "familia", "departamento", "gondola", "grupo"],
  code: ["codigo", "codigo de barras", "cod. barras", "cod barras", "cod", "cod.", "ean", "sku", "plu", "barras"],
  description: ["descripcion", "observaciones"],
  saleUnit: ["se vende", "venta", "unidad", "unidad de medida", "u. medida", "um", "tipo de venta"],
  // "Cantidad" queda afuera a propósito: en muchas listas es lo que trae el paquete.
  stock: ["stock", "stock actual", "stock disponible", "existencia", "existencias"],
};

export const clavePlanilla = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function ubicarColumnas(titulos: string[]): Partial<Record<Columna, number>> {
  const claves = titulos.map(clavePlanilla);
  const columnas: Partial<Record<Columna, number>> = {};
  for (const [columna, opciones] of Object.entries(TITULOS) as [Columna, string[]][]) {
    const titulo = opciones.find((o) => claves.includes(o));
    if (titulo !== undefined) columnas[columna] = claves.indexOf(titulo);
  }
  // Muchos sistemas de caja llaman "Descripción" al nombre del producto.
  if (columnas.name === undefined && columnas.description !== undefined) {
    columnas.name = columnas.description;
    delete columnas.description;
  }
  return columnas;
}

/** "$ 1.234,50", "1234,5" o "1234.50" (algunos sistemas exportan con punto decimal). */
export function leerPrecio(texto: string): number | null {
  const limpio = texto.replace(/ars|\$|\s/gi, "");
  return pesosACentavos(limpio) ?? (/^\d+\.\d{1,2}$/.test(limpio) ? pesosACentavos(limpio.replace(".", ",")) : null);
}

const POR_PESO = /^(kg|kgs|kilo|kilos|kilogramo|kilogramos|peso|por peso|por kilo|gr|grs|gramos)\.?$/;
/** "Queso cremoso x kg": el nombre ya dice que va por peso ("Harina 1 kg" no). */
const NOMBRE_POR_PESO = /(^|\s)(x|por|el)\s*(kg|kilo)\.?$/;

function unidadDe(celda: string | undefined, nombre: string): UnidadVenta | null {
  if (celda !== undefined && celda.trim()) return POR_PESO.test(clavePlanilla(celda)) ? "WEIGHT" : "UNIT";
  return NOMBRE_POR_PESO.test(clavePlanilla(nombre)) ? "WEIGHT" : null;
}

/** "12", "3,500" o "-2" (vendido de más en la caja: cuenta como 0). Vacío o ilegible = null. */
function leerExistencia(texto: string | undefined): number | null {
  const limpio = (texto ?? "").replace(/\s/g, "");
  // "1.234" y "1.234,5" llevan punto de miles; "1.5" es decimal.
  const numero = Number(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(limpio) ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(",", "."));
  return limpio && Number.isFinite(numero) && numero <= MAXIMO_STOCK ? Math.max(0, numero) : null;
}

/** Texto de una celda: sin espacios de más ni el apóstrofo con que Excel fuerza texto. */
const celda = (v: string | undefined) => (v ?? "").replace(/\s+/g, " ").trim().replace(/^'/, "");

export function leerTabla(tabla: string[][]): LecturaPlanilla {
  const inicio = tabla.slice(0, 15).findIndex((f) => {
    const c = ubicarColumnas(f);
    return c.name !== undefined && c.precio !== undefined;
  });
  if (inicio < 0) {
    return { ok: false, mensaje: "No encontramos las columnas. La primera fila tiene que tener títulos: al menos “Producto” y “Precio”." };
  }
  const c = ubicarColumnas(tabla[inicio]);
  const filas: FilaImportada[] = [];
  const problemas: ProblemaFila[] = [];

  tabla.slice(inicio + 1).forEach((valores, i) => {
    const fila = inicio + i + 2;
    const de = (columna: Columna) => (c[columna] === undefined ? undefined : celda(valores[c[columna]]));
    const name = de("name") ?? "";
    const precio = de("precio") ?? "";
    if (!name && !precio) return; // fila vacía o de separación
    if (!name) return problemas.push({ fila, mensaje: "Falta el nombre." });
    const precioCents = leerPrecio(precio);
    if (!precioCents) return problemas.push({ fila, mensaje: precio ? `No se entiende el precio “${precio.slice(0, 20)}” de ${name.slice(0, 60)}.` : `Falta el precio de ${name.slice(0, 60)}.` });
    filas.push({
      fila,
      name: name.slice(0, 120),
      precioCents,
      category: de("category")?.slice(0, 60) || null,
      code: de("code")?.slice(0, 40) || null,
      description: de("description")?.slice(0, 500) || null,
      saleUnit: unidadDe(de("saleUnit"), name),
      stock: leerExistencia(de("stock")),
    });
  });

  if (filas.length === 0 && problemas.length === 0) return { ok: false, mensaje: "La planilla no tiene productos." };
  if (filas.length > MAX_FILAS_IMPORTACION) return { ok: false, mensaje: `Se pueden importar hasta ${MAX_FILAS_IMPORTACION} productos por vez. Dividí la lista en partes.` };
  return { ok: true, filas, problemas };
}

/** CSV o texto pegado desde Excel: detecta el separador y respeta las comillas. */
export function leerTextoSeparado(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, "");
  const primera = limpio.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const separador = ["\t", ";", ","].map((s) => [s, primera.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];

  const tabla: string[][] = [];
  let fila: string[] = [];
  let valor = "";
  let entreComillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i];
    if (entreComillas) {
      if (ch !== '"') valor += ch;
      else if (limpio[i + 1] === '"') valor += limpio[++i];
      else entreComillas = false;
    } else if (ch === '"' && valor === "") entreComillas = true;
    else if (ch === separador) {
      fila.push(valor);
      valor = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && limpio[i + 1] === "\n") i++;
      fila.push(valor);
      tabla.push(fila);
      fila = [];
      valor = "";
    } else valor += ch;
  }
  if (valor || fila.length) tabla.push([...fila, valor]);
  return tabla;
}

/** CSV para Excel en castellano: separador ";" y BOM para que lea bien los acentos. */
export function armarCsv(tabla: string[][]): string {
  const escapar = (v: string) => {
    // Una celda que empieza así, Excel la ejecuta como fórmula: el apóstrofo la deja como texto.
    const seguro = /^[=+\-@]/.test(v) ? `'${v}` : v;
    return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
  };
  return `﻿${tabla.map((f) => f.map(escapar).join(";")).join("\r\n")}\r\n`;
}

export const COLUMNAS_PLANILLA = ["Código", "Producto", "Categoría", "Precio", "Se vende", "Descripción"];
