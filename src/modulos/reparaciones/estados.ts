/**
 * Recorrido de una reparación. Archivo puro: lo usan el panel y el seguimiento en el navegador.
 * Es distinto del de un pedido: el equipo llega al local, se repara y vuelve.
 */

export const ESTADOS_REPARACION = ["REQUESTED", "RECEIVED", "REPAIRING", "READY", "DELIVERED", "CANCELLED"] as const;
export type EstadoReparacion = (typeof ESTADOS_REPARACION)[number];

export type TipoEquipo = "PHONE" | "TABLET";
export type Ingreso = "DROP_OFF" | "HOME_PICKUP";

export const REPARACIONES_ACTIVAS: readonly EstadoReparacion[] = ["REQUESTED", "RECEIVED", "REPAIRING", "READY"];
/** Pasos que ve el cliente, en orden. */
export const PASOS_REPARACION: readonly EstadoReparacion[] = [...REPARACIONES_ACTIVAS, "DELIVERED"];

const SIGUIENTE: Partial<Record<EstadoReparacion, EstadoReparacion>> = {
  REQUESTED: "RECEIVED",
  RECEIVED: "REPAIRING",
  REPAIRING: "READY",
  READY: "DELIVERED",
};

export const estaActiva = (estado: EstadoReparacion) => REPARACIONES_ACTIVAS.includes(estado);

/** Siguiente paso, o null si ya terminó. Es el único avance permitido; cancelar va aparte. */
export const siguientePaso = (estado: EstadoReparacion): EstadoReparacion | null => SIGUIENTE[estado] ?? null;

export const ETIQUETA_REPARACION: Record<EstadoReparacion, string> = {
  REQUESTED: "Solicitada",
  RECEIVED: "Equipo recibido",
  REPAIRING: "En reparación",
  READY: "Lista",
  DELIVERED: "Entregada",
  CANCELLED: "Cancelada",
};

export const ACCION_REPARACION: Partial<Record<EstadoReparacion, string>> = {
  RECEIVED: "Recibí el equipo",
  REPAIRING: "Empezar la reparación",
  READY: "Quedó lista",
  DELIVERED: "Entregué el equipo",
};

export const FECHA_REPARACION: Partial<Record<EstadoReparacion, "receivedAt" | "readyAt" | "deliveredAt" | "cancelledAt">> = {
  RECEIVED: "receivedAt",
  READY: "readyAt",
  DELIVERED: "deliveredAt",
  CANCELLED: "cancelledAt",
};

export const MOTIVOS_REPARACION = {
  NO_PARTS: "No conseguimos el repuesto",
  NOT_REPAIRABLE: "No tiene arreglo",
  NO_SHOW: "El equipo nunca llegó",
  CUSTOMER_REQUEST: "Lo pidió el cliente",
  DUPLICATE: "Solicitud repetida",
  OTHER: "Otro motivo",
} as const;
export type MotivoReparacion = keyof typeof MOTIVOS_REPARACION;

export const EQUIPO: Record<TipoEquipo, string> = { PHONE: "Celular", TABLET: "Tablet" };

/** Texto que ve el cliente en el seguimiento. */
export function textoReparacion(estado: EstadoReparacion, ingreso: Ingreso): string {
  switch (estado) {
    case "REQUESTED":
      return ingreso === "DROP_OFF" ? "Recibimos tu solicitud. Ya podés traer el equipo al local." : "Recibimos tu solicitud. Te vamos a escribir para coordinar cuándo pasamos a buscarlo.";
    case "RECEIVED":
      return "Ya tenemos tu equipo.";
    case "REPAIRING":
      return "Lo estamos reparando.";
    case "READY":
      return ingreso === "DROP_OFF" ? "Tu equipo está listo. Ya podés pasar a buscarlo." : "Tu equipo está listo. Te escribimos para coordinar la entrega.";
    case "DELIVERED":
      return "Entregado. ¡Gracias!";
    case "CANCELLED":
      return "La reparación se canceló.";
  }
}
