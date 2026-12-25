import { nombreEquipo } from "./equipos";
import { formatearPesos, sumarCentavos } from "@/lib/dinero";
import { EQUIPO, puedePresupuestarse, type EstadoPresupuesto, type EstadoReparacion, type Ingreso, type ItemPresupuesto, type TipoEquipo } from "./estados";

/** Mensaje de WhatsApp del local al cliente, según el estado de la reparación. Archivo puro. */
export function mensajeReparacion(
  r: { code: string; status: EstadoReparacion; deviceType: TipoEquipo; deviceBrand: string; deviceModel: string; intake: Ingreso; customerName: string | null; quote?: { status: EstadoPresupuesto; items: ItemPresupuesto[] } | null; warrantyUntil?: string | null },
  negocio: { name: string; address: string | null },
  urlSeguimiento: string,
): string {
  const nombre = r.customerName?.trim().split(/\s+/)[0];
  const hola = `¡Hola${nombre ? ` ${nombre}` : ""}! Te escribimos de ${negocio.name} por tu ${EQUIPO[r.deviceType].toLowerCase()} ${nombreEquipo(r)} (reparación ${r.code}).`;
  if (r.quote?.status === "PENDING" && puedePresupuestarse(r.status)) {
    return `${hola} Ya lo revisamos: el arreglo sale ${formatearPesos(sumarCentavos(r.quote.items.map((i) => i.priceCents)))}. Mirá el detalle y decinos si lo hacemos acá: ${urlSeguimiento}`;
  }
  const donde = negocio.address ? ` en ${negocio.address}` : "";
  const cuerpo: Record<EstadoReparacion, string> = {
    REQUESTED: r.intake === "HOME_PICKUP" ? "¿Qué día y horario te queda bien para que pasemos a buscarlo?" : `Podés traerlo cuando quieras${donde}.`,
    RECEIVED: "Ya lo tenemos en el taller.",
    REPAIRING: "Ya lo estamos reparando.",
    READY: r.intake === "HOME_PICKUP" ? "¡Quedó listo! ¿Cuándo te lo llevamos?" : `¡Quedó listo! Ya podés pasar a buscarlo${donde}.`,
    DELIVERED: `${r.warrantyUntil ? `La reparación tiene garantía hasta el ${r.warrantyUntil.split("-").reverse().join("/")}. ` : ""}¡Gracias por confiar en nosotros!`,
    CANCELLED: "Tuvimos que cancelar la reparación. Cualquier duda, escribinos por acá.",
  };
  const cerrada = r.status === "DELIVERED" || r.status === "CANCELLED";
  return `${hola} ${cuerpo[r.status]}${cerrada ? "" : `\nSeguila acá: ${urlSeguimiento}`}`;
}
