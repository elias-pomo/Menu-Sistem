/**
 * Fondo de mosaico propio de un local, detrás de todo el menú. La imagen se repite, así que sus bordes tienen que
 * coincidir; va en public/marcas/{local}. `ancho` es lo que ocupa cada baldosa en pantalla (px).
 */
type Fondo = { url: string; ancho: number; opacidad: number };

const BAUTY: Fondo = { url: "/marcas/bauty/mosaico.webp", ancho: 215, opacidad: 0.13 };

const FONDOS: Record<string, Fondo> = { "bauty-burger": BAUTY };

export const fondoDe = (slug: string): Fondo | null => FONDOS[slug] ?? null;
