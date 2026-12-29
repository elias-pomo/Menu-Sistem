import type { EstadoPedido } from "@/modulos/pedidos/estados";

/** Lo que falta imprimir en este dispositivo: ya confirmado, todavía en la cocina y sin imprimir acá. Archivo puro. */
export function porImprimir<P extends { id: string; status: EstadoPedido; confirmedAt: string | null }>(pedidos: readonly P[], impresos: ReadonlySet<string>): P[] {
  return pedidos
    .filter((p) => (p.status === "CONFIRMED" || p.status === "PREPARING") && !impresos.has(p.id))
    .sort((a, b) => (a.confirmedAt ?? "").localeCompare(b.confirmedAt ?? ""));
}
