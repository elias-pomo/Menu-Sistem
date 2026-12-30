import { esUbicacion, type Ubicacion } from "@/lib/ubicacion";
import { lineaDireccion } from "@/modulos/pedidos/direccion";
import type { ContactoPedido } from "@/modulos/whatsapp/mensajes";
import { leerCarrito, type ItemCarrito } from "./carrito";

/**
 * Nombre, celular y dirección recordados en el dispositivo para el próximo pedido (sección 10 del
 * plan). Solo se leen en el navegador, nunca en el render del servidor.
 */

export type DatosCliente = {
  name: string;
  phone: string;
  neighborhood: string;
  /** Manzana y casa, o avenida y altura. */
  street: string;
  reference: string;
  /** Casa marcada en el mapa. */
  location: Ubicacion | null;
  /** Dirección para la que se marcó (`claveDireccion`); vacío si se marcó recién. */
  locationFor: string;
};

const claveDireccion = (d: DatosCliente) => `${d.neighborhood}|${d.street}`.toLowerCase().replace(/\s+/g, " ").trim();

/** El pin guardado vale solo para la misma dirección: si la cambió, mandaría el pedido a la casa anterior. */
export const ubicacionVigente = (d: DatosCliente) => (!d.locationFor || d.locationFor === claveDireccion(d) ? d.location : null);

export const DATOS_VACIOS: DatosCliente = { name: "", phone: "", neighborhood: "", street: "", reference: "", location: null, locationFor: "" };

const CLAVE = "cliente";

export function leerDatosCliente(): DatosCliente {
  try {
    const guardado = JSON.parse(window.localStorage.getItem(CLAVE) ?? "null") as (Partial<DatosCliente> & { number?: string; unit?: string }) | null;
    if (!guardado || typeof guardado !== "object") return DATOS_VACIOS;
    // Antes se guardaban calle, altura y piso por separado: se juntan en la dirección.
    if (guardado.number || guardado.unit) guardado.street = lineaDireccion({ ...guardado, street: guardado.street ?? "" }).slice(0, 80);
    const textos = Object.fromEntries(
      Object.entries(DATOS_VACIOS).map(([k, v]) => [k, typeof guardado[k as keyof DatosCliente] === "string" ? guardado[k as keyof DatosCliente] : v]),
    ) as DatosCliente;
    return { ...textos, location: esUbicacion(guardado.location) ? { lat: guardado.location.lat, lng: guardado.location.lng } : null };
  } catch {
    return DATOS_VACIOS;
  }
}

export function guardarDatosCliente(datos: DatosCliente) {
  const location = ubicacionVigente(datos);
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify({ ...datos, location, locationFor: location ? claveDireccion(datos) : "" }));
  } catch {
    // Sin localStorage: la próxima vez se completa de nuevo.
  }
}

const CLAVE_ULTIMO = "ultimo-pedido";

/**
 * Contacto del último pedido, para armar el mensaje de WhatsApp al local desde el seguimiento. El
 * link de seguimiento no trae teléfono ni dirección, así que solo existe en el dispositivo que pidió.
 */
export function guardarContactoDelPedido(token: string, contacto: ContactoPedido) {
  try {
    window.localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ token, contacto }));
  } catch {
    // Sin localStorage no se ofrece el mensaje; el pedido ya está en el panel.
  }
}

/** Texto guardado tal cual (sirve de instantánea estable para useSyncExternalStore). */
export function leerUltimoPedido(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_ULTIMO);
  } catch {
    return null;
  }
}

/** Contacto guardado si corresponde a este pedido y está completo. */
export function contactoDe(texto: string | null, token: string): ContactoPedido | null {
  try {
    const g = JSON.parse(texto ?? "null") as { token?: string; contacto?: ContactoPedido } | null;
    const c = g?.contacto;
    if (!c || g.token !== token || typeof c.name !== "string" || typeof c.phone !== "string" || typeof c.note !== "string") return null;
    return c;
  } catch {
    return null;
  }
}

const CLAVE_ABRIR = "abrir-whatsapp";

/** Recién confirmado: el seguimiento tiene que abrir WhatsApp solo, una única vez. */
export function pedirAbrirWhatsapp(token: string) {
  try {
    window.sessionStorage.setItem(CLAVE_ABRIR, token);
  } catch {
    // Sin sessionStorage queda el botón.
  }
}

/** Consume el pedido de apertura: al volver o recargar no se abre de nuevo. */
export function tomarAbrirWhatsapp(token: string): boolean {
  try {
    if (window.sessionStorage.getItem(CLAVE_ABRIR) !== token) return false;
    window.sessionStorage.removeItem(CLAVE_ABRIR);
    return true;
  } catch {
    return false;
  }
}

const claveItems = (slug: string) => `ultimo-pedido:${slug}`;

/** Lo que pidió la última vez en este local, para "Repetir tu último pedido". */
export function guardarItemsDelPedido(slug: string, items: ItemCarrito[]) {
  try {
    window.localStorage.setItem(claveItems(slug), JSON.stringify({ menuVersion: 0, items }));
  } catch {
    // Sin localStorage no se ofrece repetirlo.
  }
}

export function leerItemsDelUltimoPedido(slug: string): ItemCarrito[] {
  try {
    return leerCarrito(window.localStorage.getItem(claveItems(slug))).items;
  } catch {
    return [];
  }
}
