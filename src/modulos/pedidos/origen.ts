/** De dónde vino el pedido. Archivo puro: lo usan el panel y el servidor. */

export const ORIGENES = ["WEB", "WHATSAPP", "PHONE", "COUNTER"] as const;
export type OrigenPedido = (typeof ORIGENES)[number];

/** Los que carga el local a mano. */
export const ORIGENES_MANUALES = ["WHATSAPP", "PHONE", "COUNTER"] as const satisfies readonly OrigenPedido[];

export const ETIQUETA_ORIGEN: Record<OrigenPedido, string> = { WEB: "Menú digital", WHATSAPP: "WhatsApp", PHONE: "Teléfono", COUNTER: "Mostrador" };

/** Cómo figura quien no dejó el nombre. */
export const CLIENTE_SIN_NOMBRE: Record<(typeof ORIGENES_MANUALES)[number], string> = { WHATSAPP: "Cliente de WhatsApp", PHONE: "Cliente por teléfono", COUNTER: "Cliente de mostrador" };
