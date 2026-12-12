/** Archivo puro: lo usa el formulario de alta en el navegador. */

/** "Pizzería Don Ñato" → "pizzeria-don-nato". */
export function sugerirSlug(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}
