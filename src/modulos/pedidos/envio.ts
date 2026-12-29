import { formatearPesos } from "@/lib/dinero";

/**
 * Costo de envío: fijo, o por barrio o zona cuando el local carga una lista. Archivo puro: lo usan el
 * menú en el navegador y el servidor, que siempre vuelve a buscar el importe en la base.
 */

export type ZonaEnvio = { id: string; name: string; feeCents: number };

/** Para comparar barrios sin importar mayúsculas, acentos ni espacios. */
export const claveBarrio = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Con una sola zona cargada no hay nada que elegir: es la cobertura del local y el cliente escribe su barrio. */
export const zonaUnica = (zonas: readonly ZonaEnvio[]): ZonaEnvio | null => (zonas.length === 1 ? zonas[0] : null);

/** El barrio que queda en el pedido: el de la lista o, con una sola zona, el que escribió el cliente. */
export const barrioDeEntrega = (zonas: readonly ZonaEnvio[], zona: ZonaEnvio | null, escrito: string): string => (zona && !zonaUnica(zonas) ? zona.name : escrito);

/** Por id o, si no vino (página abierta de antes), por el nombre del barrio. */
export function buscarZona(zonas: readonly ZonaEnvio[], pedido: { zoneId?: string | null; neighborhood?: string | null }): ZonaEnvio | null {
  if (pedido.zoneId) return zonas.find((z) => z.id === pedido.zoneId) ?? null;
  const unica = zonaUnica(zonas);
  if (unica) return unica;
  const barrio = claveBarrio(pedido.neighborhood ?? "");
  return (barrio && zonas.find((z) => claveBarrio(z.name) === barrio)) || null;
}

type Tarifa = { deliveryFeeCents: number; deliveryZones: readonly ZonaEnvio[] };

/** Rango de tarifas del local: iguales si el costo es fijo o todas las zonas cuestan lo mismo. */
export function rangoEnvio({ deliveryFeeCents, deliveryZones }: Tarifa): { desde: number; hasta: number } {
  if (deliveryZones.length === 0) return { desde: deliveryFeeCents, hasta: deliveryFeeCents };
  const costos = deliveryZones.map((z) => z.feeCents);
  return { desde: Math.min(...costos), hasta: Math.max(...costos) };
}

/** "Envío $ 1.500", "Envío desde $ 1.500", "Envío gratis" o "Envío según tu barrio" (hay zonas gratis y pagas). */
export function textoEnvio(negocio: Tarifa): string {
  const { desde, hasta } = rangoEnvio(negocio);
  if (desde === hasta) return desde ? `Envío ${formatearPesos(desde)}` : "Envío gratis";
  return desde ? `Envío desde ${formatearPesos(desde)}` : "Envío según tu barrio";
}
