import type { TipoEquipo } from "./estados";

/** Marcas que se ofrecen con un toque. "Otra" abre un campo para escribirla. Archivo puro. */
export const MARCAS: Record<TipoEquipo, readonly string[]> = {
  PHONE: ["Samsung", "Motorola", "iPhone", "Xiaomi"],
  TABLET: ["Samsung", "iPad", "Lenovo", "Xiaomi"],
};

export const EJEMPLO_MODELO: Record<string, string> = {
  Samsung: "Galaxy A54",
  Motorola: "Moto G84",
  iPhone: "iPhone 13",
  Xiaomi: "Redmi Note 13",
  iPad: "iPad 9ª generación",
  Lenovo: "Tab M10",
};

export const MAXIMO_TRABAJOS = 8;

/** "Samsung Galaxy A54", pero "iPhone 13" y no "iPhone iPhone 13": mucha gente repite la marca en el modelo. */
export const nombreEquipo = ({ deviceBrand, deviceModel }: { deviceBrand: string; deviceModel: string }) =>
  deviceModel.toLowerCase().startsWith(deviceBrand.toLowerCase()) ? deviceModel : `${deviceBrand} ${deviceModel}`;
