/**
 * Fondo de mosaico propio de un local, detrás de todo el menú. La imagen se repite, así que sus bordes tienen que
 * coincidir; va en public/marcas/{local}. `ancho` es lo que ocupa cada baldosa en pantalla (px).
 */
/** `brillo`: el tono claro del color del local, para el degradé de los botones. */
type Fondo = { url: string; ancho: number; opacidad: number; brillo: string };

const BAUTY: Fondo = { url: "/marcas/bauty/mosaico.webp", ancho: 215, opacidad: 0.13, brillo: "#ff8a3d" };
const HAWKENS: Fondo = { url: "/marcas/hawkens/mosaico.webp", ancho: 215, opacidad: 0.13, brillo: "#ffd873" };

const FONDOS: Record<string, Fondo> = { "bauty-burger": BAUTY, "hawkens-food": HAWKENS };

export const fondoDe = (slug: string): Fondo | null => FONDOS[slug] ?? null;
