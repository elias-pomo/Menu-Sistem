import type { LogoEnPiezas } from "./tipos";

/** Logo de Bauty Burger separado en piezas, en el orden en que se apilan. Medidas en pixeles del original. */
export const BAUTY: LogoEnPiezas = {
  hoja: { url: "/marcas/bauty/logo-piezas.webp", w: 1000, h: 2091 },
  cuadro: { w: 900, h: 856 },
  /** [grupo, x, y, ancho, alto, x en la hoja, y en la hoja] */
  piezas: [
    ["aro", 21, -3, 849, 862, 0, 0],
    ["llama", 152, 99, 110, 206, 110, 1475],
    ["llama", 605, 56, 106, 209, 0, 1475],
    ["lineas", 87, 302, 105, 69, 183, 2019],
    ["lineas", 688, 247, 98, 64, 292, 2019],
    ["base", 219, 299, 448, 113, 0, 1814],
    ["carne", 210, 255, 460, 77, 359, 1931],
    ["queso", 195, 211, 493, 116, 286, 1688],
    ["tapa", 212, 65, 451, 191, 224, 1475],
    ["marco", -3, 276, 907, 369, 0, 866],
    ["nombre", 31, 386, 214, 224, 313, 1239],
    ["nombre", 205, 368, 202, 221, 531, 1239],
    ["nombre", 393, 347, 174, 218, 737, 1239],
    ["nombre", 560, 316, 309, 232, 0, 1239],
    ["segunda", 206, 586, 95, 123, 772, 1475],
    ["segunda", 295, 574, 89, 125, 679, 1475],
    ["segunda", 367, 567, 94, 122, 871, 1475],
    ["segunda", 448, 558, 92, 118, 190, 1688],
    ["segunda", 526, 547, 86, 122, 0, 1688],
    ["segunda", 599, 542, 96, 119, 90, 1688],
    ["rayo-izq", 56, 620, 162, 59, 394, 2019],
    ["rayo-der", 680, 551, 179, 72, 0, 2019],
    ["raya", 313, 654, 355, 84, 0, 1931],
    ["estrella", 115, 254, 60, 56, 560, 2019],
    ["estrella", 696, 199, 56, 54, 624, 2019],
    ["estrella", 259, 700, 52, 51, 684, 2019],
    ["estrella", 612, 681, 52, 49, 740, 2019],
    ["lema", 295, 706, 334, 90, 452, 1814],
  ],
};
