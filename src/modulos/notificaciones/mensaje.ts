import { formatearPesos, type Centavos } from "@/lib/dinero";

/**
 * Texto del aviso push de pedido nuevo. Puro, sin dependencias del servidor: lo prueban los tests de
 * unidad. Lleva solo lo que el local necesita para decidir si abre el panel; nada de teléfono ni
 * dirección, porque la notificación se ve con el celular bloqueado.
 */

export type AvisoPedido = {
  code: string;
  fulfillment: "PICKUP" | "DELIVERY";
  customerName: string;
  totalCents: Centavos;
};

export type MensajePush = {
  title: string;
  body: string;
  /** Mismo tag = reemplaza la notificación anterior del mismo pedido en vez de apilarla. */
  tag: string;
  url: string;
};

const MAX_NOMBRE = 30;

export function mensajePedidoNuevo(pedido: AvisoPedido): MensajePush {
  const nombre = pedido.customerName.trim();
  const corto = nombre.length > MAX_NOMBRE ? `${nombre.slice(0, MAX_NOMBRE - 1)}…` : nombre;
  const entrega = pedido.fulfillment === "DELIVERY" ? "Delivery" : "Retiro";
  return {
    title: `Pedido nuevo ${pedido.code}`,
    body: `${entrega} · ${formatearPesos(pedido.totalCents)} · ${corto}`,
    tag: `pedido-${pedido.code}`,
    url: "/admin",
  };
}

export type AvisoReparacion = { code: string; equipo: string; customerName: string; /** null: hay que revisarlo para dar un precio. */ totalCents: Centavos | null };

export function mensajeReparacionNueva(r: AvisoReparacion): MensajePush {
  const corto = (t: string) => (t.length > MAX_NOMBRE ? `${t.slice(0, MAX_NOMBRE - 1)}…` : t);
  return {
    title: `Reparación nueva ${r.code}`,
    body: `${corto(r.equipo.trim())} · ${r.totalCents === null ? "Revisar" : formatearPesos(r.totalCents)} · ${corto(r.customerName.trim())}`,
    tag: `reparacion-${r.code}`,
    url: "/admin/reparaciones",
  };
}

export type AvisoRespuesta = { code: string; equipo: string; aprobado: boolean };

export const mensajeRespuestaPresupuesto = (r: AvisoRespuesta): MensajePush => ({
  title: `${r.aprobado ? "Aceptaron" : "No aceptaron"} el presupuesto ${r.code}`,
  body: `${r.equipo.trim().slice(0, 60)} · ${r.aprobado ? "Ya podés repararlo" : "Mirá cómo sigue en el Taller"}`,
  tag: `reparacion-${r.code}`,
  url: "/admin/reparaciones",
});

/** Aviso que el usuario se manda a sí mismo desde el panel para comprobar que le llegan. */
export function mensajePrueba(): MensajePush {
  return { title: "Avisos activados", body: "Así te va a llegar cada pedido nuevo.", tag: "prueba", url: "/admin" };
}
