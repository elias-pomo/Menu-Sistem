import { nombreEquipo } from "./equipos";
import { EQUIPO, type EstadoReparacion, type Ingreso, type TipoEquipo } from "./estados";

/** Mensaje de WhatsApp del local al cliente, según el estado de la reparación. Archivo puro. */
export function mensajeReparacion(
  r: { code: string; status: EstadoReparacion; deviceType: TipoEquipo; deviceBrand: string; deviceModel: string; intake: Ingreso; customerName: string | null },
  negocio: { name: string; address: string | null },
  urlSeguimiento: string,
): string {
  const nombre = r.customerName?.trim().split(/\s+/)[0];
  const hola = `¡Hola${nombre ? ` ${nombre}` : ""}! Te escribimos de ${negocio.name} por tu ${EQUIPO[r.deviceType].toLowerCase()} ${nombreEquipo(r)} (reparación ${r.code}).`;
  const donde = negocio.address ? ` en ${negocio.address}` : "";
  const cuerpo: Record<EstadoReparacion, string> = {
    REQUESTED: r.intake === "HOME_PICKUP" ? "¿Qué día y horario te queda bien para que pasemos a buscarlo?" : `Podés traerlo cuando quieras${donde}.`,
    RECEIVED: "Ya lo tenemos en el taller.",
    REPAIRING: "Ya lo estamos reparando.",
    READY: r.intake === "HOME_PICKUP" ? "¡Quedó listo! ¿Cuándo te lo llevamos?" : `¡Quedó listo! Ya podés pasar a buscarlo${donde}.`,
    DELIVERED: "¡Gracias por confiar en nosotros!",
    CANCELLED: "Tuvimos que cancelar la reparación. Cualquier duda, escribinos por acá.",
  };
  const cerrada = r.status === "DELIVERED" || r.status === "CANCELLED";
  return `${hola} ${cuerpo[r.status]}${cerrada ? "" : `\nSeguila acá: ${urlSeguimiento}`}`;
}
