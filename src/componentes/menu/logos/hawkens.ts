import type { LogoEnPiezas } from "./tipos";

/** Logo de Hawken's Food separado en piezas, en el orden en que se apilan. Medidas en pixeles del original. */
export const HAWKENS: LogoEnPiezas = {
  hoja: { url: "/marcas/hawkens/logo-piezas.webp", w: 1000, h: 2075 },
  cuadro: { w: 900, h: 856 },
  /** [grupo, x, y, ancho, alto, x en la hoja, y en la hoja] */
  piezas: [
    ["aro", 24, 2, 852, 852, 0, 0],
    ["llama", 93, 93, 139, 312, 854, 0],
    ["llama", 668, 93, 139, 312, 0, 854],
    ["base", 234, 318, 432, 124, 458, 1835],
    ["carne", 234, 246, 432, 140, 459, 1655],
    ["queso", 222, 212, 456, 125, 0, 1835],
    ["tapa", 234, 62, 432, 188, 0, 1465],
    ["marco", 20, 344, 867, 295, 0, 1168],
    ["nombre", 31, 449, 116, 178, 0, 1655],
    ["nombre", 134, 438, 130, 177, 216, 1655],
    ["nombre", 251, 417, 164, 182, 612, 1465],
    ["nombre", 401, 403, 120, 179, 778, 1465],
    ["nombre", 513, 391, 96, 178, 118, 1655],
    ["nombre", 601, 370, 176, 188, 434, 1465],
    ["nombre", 767, 359, 109, 176, 348, 1655],
    ["segunda", 287, 604, 83, 116, 892, 1835],
    ["segunda", 355, 595, 103, 113, 0, 1962],
    ["segunda", 447, 584, 103, 113, 105, 1962],
    ["segunda", 542, 575, 101, 113, 210, 1962],
    ["rayo-izq", 171, 657, 91, 55, 417, 1962],
    ["rayo-der", 646, 597, 90, 54, 510, 1962],
    ["estrella", 280, 731, 40, 38, 602, 1962],
    ["estrella", 580, 731, 40, 38, 644, 1962],
    ["lema", 399, 705, 102, 93, 313, 1962],
  ],
};
