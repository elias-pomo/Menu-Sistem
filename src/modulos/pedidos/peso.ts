/**
 * Venta por peso (fiambre, queso, verdura). La cantidad de un producto WEIGHT se cuenta en pasos de
 * 50 g y su `priceCents` es el precio de un paso: así los importes siguen siendo enteros y el
 * cálculo del pedido es el mismo que por unidad. Al usuario siempre se le muestran kilos y gramos.
 * Archivo puro: lo usan el menú y el panel en el navegador.
 */

export type UnidadVenta = "UNIT" | "WEIGHT";

export const GRAMOS_POR_PASO = 50;
export const PASOS_POR_KILO = 1000 / GRAMOS_POR_PASO;

/** Cantidad con la que se abre un producto por peso: un cuarto kilo. */
export const PASOS_INICIALES = 250 / GRAMOS_POR_PASO;

/** Atajos para elegir el peso. */
export const ATAJOS_PESO = [
  { texto: "100 g", pasos: 2 },
  { texto: "¼ kg", pasos: 5 },
  { texto: "½ kg", pasos: 10 },
  { texto: "1 kg", pasos: 20 },
] as const;

/** Tope por ítem: 50 unidades o 5 kg. La base admite hasta 100 en los dos casos. */
export const MAXIMO_POR_UNIDAD: Record<UnidadVenta, number> = { UNIT: 50, WEIGHT: 100 };

export const precioPorKilo = (centavosPorPaso: number) => centavosPorPaso * PASOS_POR_KILO;

/** Precio para mostrar: el de la unidad, o el del kilo si va por peso. */
export const precioDeLista = (centavos: number, unidad: UnidadVenta) => (unidad === "WEIGHT" ? precioPorKilo(centavos) : centavos);

/** Precio de un paso a partir del precio por kilo, o null si no da centavos enteros. */
export function precioPorPaso(centavosPorKilo: number): number | null {
  return centavosPorKilo % PASOS_POR_KILO === 0 ? centavosPorKilo / PASOS_POR_KILO : null;
}

/** "250 g", "1 kg", "1,5 kg". */
export function textoPeso(pasos: number): string {
  const gramos = pasos * GRAMOS_POR_PASO;
  return gramos < 1000 ? `${gramos} g` : `${String(gramos / 1000).replace(".", ",")} kg`;
}

/** Tope del stock que se puede cargar. */
export const MAXIMO_STOCK = 1_000_000;

/** Lo que escribe el local ("12", o "2,5" kilos) en unidades o pasos de 50 g; null si no se entiende. */
export function leerStock(texto: string, unidad: UnidadVenta): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (!(unidad === "WEIGHT" ? /^\d+(\.\d+)?$/ : /^\d+$/).test(limpio)) return null;
  const cantidad = unidad === "WEIGHT" ? Math.floor(Number(limpio) * PASOS_POR_KILO + 1e-9) : Number(limpio);
  return cantidad <= MAXIMO_STOCK ? cantidad : null;
}

/** El stock como se escribe en el campo: "12" o "2,5" (kilos). */
export const escribirStock = (stock: number, unidad: UnidadVenta) => (unidad === "WEIGHT" ? String(stock / PASOS_POR_KILO).replace(".", ",") : String(stock));

/** Cantidad para listas: "2×" o "250 g". */
export function textoCantidad(cantidad: number, unidad: UnidadVenta): string {
  return unidad === "WEIGHT" ? textoPeso(cantidad) : `${cantidad}×`;
}

/** Cuántos productos cuenta un ítem: lo que va por peso es uno solo, sin importar los gramos. */
export const unidadesDe = (cantidad: number, unidad: UnidadVenta) => (unidad === "WEIGHT" ? 1 : cantidad);
