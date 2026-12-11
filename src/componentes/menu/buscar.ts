import type { CategoriaPublica, ProductoPublico } from "@/modulos/menu/tipos";

/**
 * Búsqueda en el catálogo, en el navegador: responde al instante porque el menú ya está descargado.
 * No distingue acentos ni mayúsculas, tolera plurales y acepta las palabras en cualquier orden.
 */

/** A partir de cuántos productos el menú se muestra como catálogo: góndolas y buscador. */
export const MINIMO_CATALOGO = 60;

export type EntradaIndice = { producto: ProductoPublico; nombre: string; texto: string; codigo: string };

export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** "galletitas" encuentra "galletita" y "limones", "limón": las palabras largas se comparan sin el plural. */
const raiz = (palabra: string) => (palabra.length > 5 && palabra.endsWith("es") ? palabra.slice(0, -2) : palabra.length > 4 && palabra.endsWith("s") ? palabra.slice(0, -1) : palabra);

export function crearIndice(categorias: readonly CategoriaPublica[]): EntradaIndice[] {
  return categorias.flatMap((c) =>
    c.products.map((producto) => ({
      producto,
      nombre: normalizar(producto.name),
      texto: normalizar(`${producto.name} ${producto.description ?? ""} ${producto.tags.join(" ")} ${c.name}`),
      codigo: normalizar(producto.code ?? ""),
    })),
  );
}

/** Productos que tienen todas las palabras, primero los que las llevan al principio del nombre. */
export function buscarProductos(indice: readonly EntradaIndice[], consulta: string): ProductoPublico[] {
  const limpia = normalizar(consulta);
  const palabras = limpia.split(/\s+/).filter(Boolean).map(raiz);
  if (palabras.length === 0) return [];
  const encontrados: { producto: ProductoPublico; puntos: number }[] = [];
  for (const e of indice) {
    if (e.codigo && e.codigo === limpia) {
      encontrados.push({ producto: e.producto, puntos: 100 });
      continue;
    }
    if (!palabras.every((p) => e.texto.includes(p))) continue;
    const puntos = palabras.reduce((s, p) => s + (e.nombre.startsWith(p) ? 4 : ` ${e.nombre}`.includes(` ${p}`) ? 3 : e.nombre.includes(p) ? 1 : 0), 0);
    encontrados.push({ producto: e.producto, puntos: puntos - (e.producto.isSoldOut ? 0.5 : 0) });
  }
  // sort es estable: a igual puntaje queda el orden del catálogo.
  return encontrados.sort((a, b) => b.puntos - a.puntos).map((e) => e.producto);
}
