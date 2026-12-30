/** Un logo cortado en piezas: cada grupo entra con su animación en la precarga (globals.css, sección Precarga). */
type Grupo = "aro" | "llama" | "lineas" | "base" | "carne" | "queso" | "tapa" | "marco" | "nombre" | "segunda" | "rayo-izq" | "rayo-der" | "raya" | "estrella" | "lema";

export type LogoEnPiezas = {
  hoja: { url: string; w: number; h: number };
  cuadro: { w: number; h: number };
  /** [grupo, x, y, ancho, alto, x en la hoja, y en la hoja] */
  piezas: [Grupo, number, number, number, number, number, number][];
};
