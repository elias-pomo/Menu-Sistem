import { z } from "zod";
import { normalizarCelularAR } from "@/lib/telefono";
import { MAXIMO_TRABAJOS } from "./equipos";
import { ESTADOS_REPARACION, MOTIVOS_REPARACION, type MotivoReparacion } from "./estados";

/** Validación de solicitudes y trabajos del servicio técnico. */

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Hasta ${max} caracteres.`)
    .nullish()
    .transform((v) => v || null);
const texto = (max: number, falta: string) => z.string({ error: falta }).trim().min(1, falta).max(max, `Hasta ${max} caracteres.`);

/** $ 2.000.000 por trabajo: con el máximo de trabajos, el total entra en un entero de la base. */
const MAX_PRECIO = 200_000_000;

export const ReparacionNueva = z
  .object({
    clientRequestId: z.uuid(),
    deviceType: z.enum(["PHONE", "TABLET"], { error: "Elegí qué equipo es." }),
    deviceBrand: texto(40, "Elegí la marca."),
    deviceModel: texto(60, "Ingresá el modelo."),
    /** El precio que vio el cliente solo sirve para avisarle si cambió. */
    services: z
      .array(z.object({ id: z.uuid(), expectedCents: z.number().int().min(0) }).strict())
      .max(MAXIMO_TRABAJOS, `Hasta ${MAXIMO_TRABAJOS} trabajos por solicitud.`)
      .refine((l) => new Set(l.map((s) => s.id)).size === l.length, "Hay trabajos repetidos."),
    /** "No sé qué tiene": va sin trabajos y el local pasa el precio después de revisarlo. */
    diagnosis: z.boolean(),
    fault: texto(200, "Contanos qué le pasa."),
    details: opcional(500),
    intake: z.enum(["DROP_OFF", "HOME_PICKUP"], { error: "Elegí cómo nos llega." }),
    customer: z
      .object({
        name: texto(80, "Ingresá tu nombre."),
        phone: z
          .string({ error: "Ingresá tu celular." })
          .max(30, "Revisá el número.")
          .transform((v, ctx) => {
            const e164 = normalizarCelularAR(v);
            if (e164) return e164;
            ctx.addIssue({ code: "custom", message: "Ingresá un celular válido, con código de área (ej.: 381 555 1234)." });
            return z.NEVER;
          }),
      })
      .strict(),
    address: z
      .object({ neighborhood: texto(60, "Ingresá el barrio."), street: texto(80, "Ingresá la dirección."), reference: opcional(120) })
      .strict()
      .nullish(),
  })
  .strict()
  // Con `when`, estas reglas corren aunque falten otros datos: así el cliente ve todo lo que falta de una vez.
  .refine((r) => !Array.isArray(r?.services) || (r.diagnosis ? r.services.length === 0 : r.services.length > 0), {
    path: ["services"],
    message: "Elegí al menos un trabajo, o pedí que lo revisemos.",
    when: () => true,
  })
  .refine((r) => r?.intake !== "HOME_PICKUP" || !!r.address, { path: ["address", "street"], message: "Ingresá la dirección.", when: () => true });
export type ReparacionNuevaDatos = z.infer<typeof ReparacionNueva>;

export const AvanceReparacion = z.object({ expectedStatus: z.enum(ESTADOS_REPARACION) }).strict();

export const CancelacionReparacion = z
  .object({
    expectedStatus: z.enum(ESTADOS_REPARACION),
    reason: z.enum(Object.keys(MOTIVOS_REPARACION) as [MotivoReparacion, ...MotivoReparacion[]], { error: "Elegí un motivo." }),
    note: opcional(200),
  })
  .strict();

const NOMBRE_TRABAJO_MAX = 80;
export const PresupuestoNuevo = z
  .object({
    expectedStatus: z.enum(ESTADOS_REPARACION),
    items: z
      .array(z.object({ name: texto(NOMBRE_TRABAJO_MAX, "Falta el trabajo."), priceCents: z.number({ error: "Ingresá un precio." }).int().min(0, "El precio no puede ser negativo.").max(MAX_PRECIO, "El precio máximo es $ 2.000.000.") }).strict())
      .min(1, "Agregá al menos un trabajo.")
      .max(MAXIMO_TRABAJOS, `Hasta ${MAXIMO_TRABAJOS} trabajos.`),
    note: opcional(300),
  })
  .strict();
export type PresupuestoNuevoDatos = z.infer<typeof PresupuestoNuevo>;

/** `quotedAt` dice a qué presupuesto se responde: si el local mandó otro mientras tanto, se rechaza. */
export const RespuestaPresupuesto = z.object({ approve: z.boolean(), quotedAt: z.iso.datetime() }).strict();

const nombreTrabajo = texto(80, "Falta el nombre del trabajo.");
const precioTrabajo = z.number({ error: "Ingresá un precio." }).int().min(0, "El precio no puede ser negativo.").max(MAX_PRECIO, "El precio máximo es $ 2.000.000.");

export const TrabajoNuevo = z.object({ name: nombreTrabajo, description: opcional(200), priceCents: precioTrabajo }).strict();
export const TrabajoCambios = z
  .object({
    name: nombreTrabajo.optional(),
    // Sin `opcional`: ese convierte "no vino" en null y borraría la descripción.
    description: z.string().trim().max(200, "Hasta 200 caracteres.").nullable().optional(),
    priceCents: precioTrabajo.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "No hay cambios.");
