import { formatearPesos } from "@/lib/dinero";

/** Descuento de un cupón. Archivo puro: el navegador lo muestra y el servidor lo vuelve a calcular. */

export type TipoCupon = "PERCENT" | "AMOUNT";
export type CuponAplicable = { code: string; kind: TipoCupon; value: number; minOrderCents: number };

/** Sin espacios ni minúsculas: "hola 10" y "HOLA10" son el mismo cupón. */
export const normalizarCodigo = (texto: string) => texto.replace(/\s+/g, "").toUpperCase();

/** Centavos a descontar de los productos. Nunca más que el subtotal; el porcentaje se redondea a favor del cliente, a pesos enteros. */
export function descuentoDe(cupon: Pick<CuponAplicable, "kind" | "value">, subtotalCents: number): number {
  const descuento = cupon.kind === "AMOUNT" ? cupon.value : Math.ceil((subtotalCents * cupon.value) / 100 / 100) * 100;
  return Math.min(descuento, subtotalCents);
}

export const textoCupon = (cupon: Pick<CuponAplicable, "kind" | "value">) => (cupon.kind === "PERCENT" ? `${cupon.value} % de descuento` : `${formatearPesos(cupon.value)} de descuento`);
