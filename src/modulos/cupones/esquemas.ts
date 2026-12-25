import { z } from "zod";
import { MAX_CENTAVOS } from "@/lib/dinero";
import { normalizarCodigo } from "./calculo";

/** Validación de los cupones. */

const centavos = z.number({ error: "Ingresá un importe." }).int().min(0, "El importe no puede ser negativo.").max(MAX_CENTAVOS, "Importe demasiado grande.");

export const CuponNuevo = z
  .object({
    code: z
      .string({ error: "Falta el código." })
      .max(40)
      .transform(normalizarCodigo)
      .refine((v) => /^[A-Z0-9]{3,20}$/.test(v), "Usá de 3 a 20 letras y números, sin acentos ni signos."),
    kind: z.enum(["PERCENT", "AMOUNT"], { error: "Elegí el tipo de descuento." }),
    value: z.number({ error: "Ingresá el descuento." }).int("Usá un número entero.").min(1, "Ingresá el descuento.").max(MAX_CENTAVOS, "Importe demasiado grande."),
    minOrderCents: centavos.default(0),
    maxUses: z.number().int().min(1, "Como mínimo 1.").max(100_000, "Hasta 100.000.").nullish().transform((v) => v ?? null),
    oncePerCustomer: z.boolean().default(false),
    expiresOn: z.iso.date("Revisá la fecha.").nullish().transform((v) => v ?? null),
  })
  .strict()
  .refine((c) => c.kind !== "PERCENT" || c.value <= 100, { path: ["value"], message: "El porcentaje va de 1 a 100." });
export type CuponNuevoDatos = z.infer<typeof CuponNuevo>;

export const CuponCambios = z.object({ isActive: z.boolean() }).strict();

/** El cliente prueba un código antes de confirmar. */
export const ConsultaCupon = z.object({ code: z.string().max(40).transform(normalizarCodigo), subtotalCents: z.number().int().min(0).max(MAX_CENTAVOS) }).strict();
