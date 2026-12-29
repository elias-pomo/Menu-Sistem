import { z } from "zod";

/** Validación de la plataforma (Fase 10). */

export const ESTILOS = ["NOCTURNO", "MANTEL", "MOSTRADOR", "CARAMELO", "PLANCHA", "BANCO", "HORNO", "BARRA", "VEREDA"] as const;
export const MEDIOS_DE_PAGO = ["Efectivo", "Transferencia", "Mercado Pago", "Otro"] as const;
// Los mismos que el CHECK business_slug_reserved, más las rutas de la app.
export const SLUGS_RESERVADOS = ["admin", "api", "superadmin", "static", "public", "plataforma", "panel", "demos", "ayuda", "landing", "menu-digital", "compartir"];

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.");
const pesosEnCentavos = (mensaje: string) => z.number({ error: mensaje }).int(mensaje).min(0, mensaje).max(100_000_000, mensaje);
const plan = z.string().trim().min(1, "Ingresá el plan.").max(40, "Plan: hasta 40 caracteres.");

export const LocalNuevo = z
  .object({
    name: z.string().trim().min(2, "Ingresá el nombre del local.").max(80, "Nombre: hasta 80 caracteres."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "De 3 a 40 letras minúsculas, números o guiones, sin guion al principio ni al final.")
      .refine((s) => !SLUGS_RESERVADOS.includes(s), "Ese link está reservado."),
    menuStyle: z.enum(ESTILOS, { error: "Elegí un estilo." }),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elegí un color."),
    ownerName: z.string().trim().min(2, "Ingresá el nombre del dueño.").max(80, "Nombre: hasta 80 caracteres."),
    ownerEmail: z.string().trim().toLowerCase().max(254).pipe(z.email("Ingresá un email válido.")),
    planName: plan,
    monthlyFeeCents: pesosEnCentavos("Ingresá el abono en pesos."),
  })
  .strict();
export type LocalNuevoDatos = z.infer<typeof LocalNuevo>;

export const AbonoCambios = z
  .object({ planName: plan.optional(), monthlyFeeCents: pesosEnCentavos("Ingresá el abono en pesos.").optional(), paidUntil: dia.nullable().optional() })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "No hay cambios.");
export type AbonoCambiosDatos = z.infer<typeof AbonoCambios>;

export const PagoNuevo = z
  .object({
    amountCents: z.number({ error: "Ingresá el monto." }).int().min(1, "Ingresá el monto.").max(100_000_000, "Monto demasiado alto."),
    paidOn: dia,
    method: z.enum(MEDIOS_DE_PAGO, { error: "Elegí cómo pagó." }),
    months: z.number().int().min(1, "De 1 a 24 meses.").max(24, "De 1 a 24 meses."),
    note: z.string().trim().max(200, "Nota: hasta 200 caracteres.").nullable().optional(),
  })
  .strict();
export type PagoNuevoDatos = z.infer<typeof PagoNuevo>;

export const Suspension = z
  .object({ suspended: z.boolean(), reason: z.string().trim().max(200, "Motivo: hasta 200 caracteres.").nullable().optional() })
  .strict();
