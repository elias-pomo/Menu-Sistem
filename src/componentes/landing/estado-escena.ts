/** Capas de la hamburguesa, de abajo hacia arriba. */
export const CAPAS = ["pan", "lechuga", "medallon", "cheddar", "medallon2", "cheddar2", "tomate", "tapa"] as const;
export type NombreCapa = (typeof CAPAS)[number];

/** Lo que la coreografía mueve y la escena 3D dibuja. Posiciones en píxeles del escenario. */
export type EstadoEscena = {
  x: number;
  y: number;
  /** Radio del pan, en píxeles. */
  radio: number;
  giro: number;
  inclina: number;
  ladea: number;
  /** Cuánto flota sola (0 = quieta). */
  flota: number;
  sombra: number;
  opacidad: number;
  /** 0 = sin cajita, 1 = adentro de la bandeja. */
  caja: number;
  /** 0 = tapa abierta, 1 = cerrada. */
  tapa: number;
  /** `orden`: de suelta (0) a en columna (1). `armada`: de la columna a la hamburguesa. */
  capas: { orden: number; armada: number }[];
};
