import type { Ubicacion } from "@/lib/ubicacion";

/**
 * Dirección de entrega. Archivo puro: lo usan el menú, el panel y los mensajes de WhatsApp.
 * El cliente escribe el barrio y, en un solo campo (`street`), la manzana y casa o la avenida y altura.
 * `number` y `unit` quedan por los pedidos anteriores, que guardaban calle, altura y piso por separado.
 */
export type Direccion = { street: string | null; number?: string | null; unit?: string | null; neighborhood: string | null; reference?: string | null; location?: Ubicacion | null };

/** "Mz 5, casa 12" (o "Mendoza 1200, 2B" en los pedidos anteriores), sin el barrio. */
export function lineaDireccion(d: Pick<Direccion, "street" | "number" | "unit">): string {
  return [[d.street, d.number].filter(Boolean).join(" "), d.unit].filter(Boolean).join(", ");
}
