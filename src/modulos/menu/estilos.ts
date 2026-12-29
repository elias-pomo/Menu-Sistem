/**
 * Estilos visuales del menú público. Archivo puro: lo usan el menú, los Ajustes del panel y la
 * validación. Cada estilo define tipografía, fondo y forma de las tarjetas; el color lo pone el local.
 */
export const ESTILOS_MENU = ["NOCTURNO", "MANTEL", "MOSTRADOR", "CARAMELO", "PLANCHA", "BANCO", "HORNO", "BARRA", "VEREDA"] as const;
export type EstiloMenu = (typeof ESTILOS_MENU)[number];

export const DESCRIPCION_ESTILO: Record<EstiloMenu, { nombre: string; para: string }> = {
  NOCTURNO: { nombre: "Nocturno", para: "Fondo oscuro y letra condensada. Para pizzerías, hamburgueserías y bares." },
  MANTEL: { nombre: "Mantel", para: "Papel claro y letra clásica, como una carta impresa. Para restaurantes." },
  MOSTRADOR: { nombre: "Mostrador", para: "Cálido y redondeado, con productos en grilla. Para cafeterías y panaderías." },
  CARAMELO: { nombre: "Caramelo", para: "Blanco y alegre, con toldo y fotos grandes por categoría. Para almacenes y minimarkets." },
  PLANCHA: { nombre: "Plancha", para: "Oscuro, con letras de cartel y un neón encendido. Para hamburgueserías y lomiterías." },
  BANCO: { nombre: "Banco", para: "Claro, con el paño azul de un banco de trabajo y un equipo desarmado. Para celulares y servicio técnico." },
  HORNO: { nombre: "Horno", para: "Rojo tomate y mantel a cuadros, con una pizza que se arma al entrar. Para pizzerías." },
  BARRA: { nombre: "Barra", para: "Dulce de leche y espresso, con un cortado que se sirve al entrar. Para cafeterías y panaderías." },
  VEREDA: { nombre: "Vereda", para: "Azul petróleo, con fotos y un color sobrio por sección. Para casas de comida y rotiserías." },
};
