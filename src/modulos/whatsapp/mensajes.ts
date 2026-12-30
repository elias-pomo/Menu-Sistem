import { formatearPesos } from "@/lib/dinero";
import { enlaceMapa } from "@/lib/ubicacion";
import { lineaDireccion, type Direccion } from "@/modulos/pedidos/direccion";
import { textoCantidad, type UnidadVenta } from "@/modulos/pedidos/peso";

/**
 * Avisos al cliente por WhatsApp con enlaces `wa.me` (RF-027, sección 22 del plan): el panel arma el
 * mensaje según el estado y abre el chat del cliente; el personal toca enviar. Archivo puro: lo usa
 * el panel en el navegador. El sistema nunca sabe si el mensaje se envió.
 */

export type PedidoParaMensaje = {
  code: string;
  status: string;
  fulfillment: "PICKUP" | "DELIVERY";
  customerName: string | null;
  estimatedMinutes: number | null;
  totalCents: number;
  paymentMethod: "CASH" | "TRANSFER";
  cancelReason: string | null;
};

export type NegocioParaMensaje = {
  name: string;
  address: string | null;
  transferAlias: string | null;
  transferHolder: string | null;
};

/** Por qué se canceló, como sigue la frase "tuvimos que cancelar tu pedido K7P2…". */
const MOTIVO_PARA_CLIENTE: Record<string, string> = {
  OUT_OF_STOCK: " porque nos quedamos sin stock",
  OUT_OF_ZONE: " porque tu dirección está fuera de nuestra zona de entrega",
  CLOSED: " porque ya cerramos",
  INVALID_DATA: " porque no pudimos confirmar tus datos",
  DUPLICATE: " porque estaba repetido",
};

/** Estados con mensaje. PENDING no tiene: el local todavía no respondió. */
export const ESTADOS_CON_MENSAJE = ["CONFIRMED", "PREPARING", "READY", "ON_THE_WAY", "DELIVERED", "CANCELLED"] as const;

function primerNombre(nombre: string | null): string {
  const primero = nombre?.trim().split(/\s+/)[0];
  return primero ? ` ${primero}` : "";
}

/** Texto del mensaje para el estado actual del pedido, o null si ese estado no lleva aviso. */
export function mensajeParaCliente(p: PedidoParaMensaje, negocio: NegocioParaMensaje, urlSeguimiento: string): string | null {
  const hola = `¡Hola${primerNombre(p.customerName)}!`;
  const seguimiento = `Seguilo acá: ${urlSeguimiento}`;
  const total = formatearPesos(p.totalCents);

  switch (p.status) {
    case "CONFIRMED": {
      const lineas = [`${hola} Confirmamos tu pedido ${p.code} en ${negocio.name}.${p.estimatedMinutes ? ` Va a estar listo en unos ${p.estimatedMinutes} minutos.` : ""}`];
      if (p.paymentMethod === "TRANSFER" && negocio.transferAlias) {
        lineas.push(`Podés transferir ${total} al alias ${negocio.transferAlias}${negocio.transferHolder ? ` (${negocio.transferHolder})` : ""}.`);
      }
      lineas.push(seguimiento);
      return lineas.join("\n");
    }
    case "PREPARING":
      return `${hola} Ya estamos preparando tu pedido ${p.code}.\n${seguimiento}`;
    case "READY":
      return p.fulfillment === "PICKUP"
        ? `${hola} Tu pedido ${p.code} está listo para retirar${negocio.address ? ` en ${negocio.address}` : ""}.${p.paymentMethod === "CASH" ? ` Son ${total}.` : ""}`
        : `${hola} Tu pedido ${p.code} está listo y sale en un rato.\n${seguimiento}`;
    case "ON_THE_WAY":
      return `${hola} Tu pedido ${p.code} va en camino.${p.paymentMethod === "CASH" ? ` Son ${total} en efectivo.` : ""}\n${seguimiento}`;
    case "DELIVERED":
      return `¡Gracias por tu pedido${primerNombre(p.customerName).replace(/^ /, ", ")}! Esperamos que lo disfrutes. ${negocio.name}`;
    case "CANCELLED":
      if (p.cancelReason === "CUSTOMER_REQUEST") return `Hola${primerNombre(p.customerName)}, cancelamos tu pedido ${p.code} como nos pediste.`;
      return `Hola${primerNombre(p.customerName)}, tuvimos que cancelar tu pedido ${p.code}${MOTIVO_PARA_CLIENTE[p.cancelReason ?? ""] ?? ""}. Disculpá las molestias.`;
    default:
      return null;
  }
}

/**
 * `https://wa.me/5493815551234?text=…` (sección 22). El teléfono ya viene en E.164 desde el pedido;
 * no se usa `lib/telefono` para no cargar libphonenumber en el navegador del panel.
 */
export function enlaceWhatsApp(telefonoE164: string, texto: string): string {
  return `https://wa.me/${telefonoE164.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
}

/** Datos de la entrega para quien lleva el pedido: a dónde va, a quién y cuánto cobra. */
export function mensajeParaRepartidor(p: {
  code: string;
  customerName: string | null;
  customerPhone: string | null;
  address: Direccion;
  totalCents: number;
  paymentMethod: "CASH" | "TRANSFER";
  cashChangeForCents: number | null;
  paidAt: string | null;
}): string {
  const total = formatearPesos(p.totalCents);
  const cobro = p.paidAt
    ? "Ya está cobrado."
    : p.paymentMethod === "CASH"
      ? `Cobrar ${total} en efectivo${p.cashChangeForCents ? ` (paga con ${formatearPesos(p.cashChangeForCents)})` : ""}.`
      : `${total} por transferencia: todavía no figura cobrado.`;
  return [
    `*Entrega ${p.code}*`,
    [p.customerName, p.customerPhone].filter(Boolean).map((t) => enLinea(t!)).join(" · "),
    enLinea([p.address.neighborhood, lineaDireccion(p.address)].filter(Boolean).join(", ")),
    ...(p.address.reference ? [enLinea(p.address.reference)] : []),
    ...(p.address.location ? [enlaceMapa(p.address.location)] : []),
    cobro,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Abre WhatsApp para elegir a quién mandárselo. */
export const enlaceCompartirWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

// ---------------------------------------------------------------------------------------------
// Del cliente al local: el pedido armado
// ---------------------------------------------------------------------------------------------

/** Lo que el seguimiento público no trae (no expone datos personales): sale del dispositivo del cliente. */
export type ContactoPedido = {
  name: string;
  phone: string;
  address: Direccion | null;
  note: string;
  changeForCents: number | null;
};

export type PedidoParaLocal = {
  code: string;
  fulfillment: "PICKUP" | "DELIVERY";
  paymentMethod: "CASH" | "TRANSFER";
  items: { name: string; quantity: number; saleUnit: UnidadVenta; detalle: string; note: string | null; lineTotalCents: number }[];
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  couponCode?: string | null;
  /** Alias del local, si paga por transferencia: queda a mano en el chat. */
  alias?: string | null;
  totalCents: number;
};

/** Tope del texto: un enlace demasiado largo puede no abrir. Lo que no entra se ve en el panel. */
const MAX_TEXTO_PEDIDO = 3000;

/** Una sola línea y sin los signos de formato de WhatsApp (*negrita*, _cursiva_, ~tachado~, `código`). */
const enLinea = (texto: string) => texto.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();

/**
 * El pedido completo para mandarle al local: productos, total, entrega y pago. Es una copia para
 * leer cómodo: el pedido válido es el del panel, porque el cliente puede editar el texto.
 */
export function mensajeParaLocal(p: PedidoParaLocal, contacto: ContactoPedido, urlSeguimiento: string): string {
  const direccion = contacto.address;
  const cabecera = [`*Pedido ${p.code}*`, `${enLinea(contacto.name)} · ${enLinea(contacto.phone)}`, ""];
  const pie = [
    "",
    ...(p.deliveryFeeCents > 0 || p.discountCents ? [`Subtotal: ${formatearPesos(p.subtotalCents)}`] : []),
    ...(p.discountCents ? [`Cupón ${p.couponCode ?? ""}: −${formatearPesos(p.discountCents)}`] : []),
    ...(p.deliveryFeeCents > 0 ? [`Envío: ${formatearPesos(p.deliveryFeeCents)}`] : []),
    `*Total: ${formatearPesos(p.totalCents)}*`,
    "",
    p.fulfillment === "DELIVERY" && direccion
      ? `*Entrega:* ${enLinea(direccion.neighborhood ?? "")}, ${enLinea(lineaDireccion(direccion))}${direccion.reference ? ` (${enLinea(direccion.reference)})` : ""}`
      : "*Retira en el local*",
    ...(p.fulfillment === "DELIVERY" && direccion?.location ? [`*Ubicación:* ${enlaceMapa(direccion.location)}`] : []),
    `*Pago:* ${p.paymentMethod === "TRANSFER" ? `Transferencia${p.alias ? ` al alias ${p.alias}` : ""}` : `Efectivo${contacto.changeForCents ? `, paga con ${formatearPesos(contacto.changeForCents)}` : ""}`}`,
    ...(contacto.note.trim() ? [`*Aclaración:* ${enLinea(contacto.note)}`] : []),
    "",
    `Seguimiento: ${urlSeguimiento}`,
  ];

  const productos = p.items.map((i) => {
    const extras = [i.detalle, i.note ?? ""].map(enLinea).filter(Boolean).join(" · ");
    return `• ${textoCantidad(i.quantity, i.saleUnit)} ${enLinea(i.name)}: ${formatearPesos(i.lineTotalCents)}${extras ? `\n   ${extras}` : ""}`;
  });
  let libre = MAX_TEXTO_PEDIDO - [...cabecera, ...pie].join("\n").length - 60;
  const entran: string[] = [];
  for (const linea of productos) {
    if (linea.length + 1 > libre) break;
    libre -= linea.length + 1;
    entran.push(linea);
  }
  const faltan = productos.length - entran.length;
  if (faltan > 0) entran.push(`… y ${faltan} ${faltan === 1 ? "producto" : "productos"} más (la lista completa está en el panel)`);
  return [...cabecera, ...entran, ...pie].join("\n");
}
