const NUMERO = "5493813010829";

export const enlaceWhatsapp = (mensaje: string) => `https://wa.me/${NUMERO}?text=${encodeURIComponent(mensaje)}`;
export const QUIERO_PROBAR = enlaceWhatsapp("¡Hola! Quiero probar Ecovex Pedidos en mi negocio.");
export const NECESITO_AYUDA = enlaceWhatsapp("¡Hola! Necesito ayuda con Ecovex Pedidos.");
