import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/bd";
import { sumarCentavos } from "@/lib/dinero";
import { AppError, noEncontrado } from "@/lib/errores";
import { registrarEventos, superaLimite } from "@/lib/limite-uso";
import { FORMATO_TOKEN_PUBLICO, generarCodigoCorto, generarTokenPublico } from "@/lib/tokens";
import { fechaDeNegocio, MENSAJE_SUSPENDIDO, obtenerNegocioPorSlug, type NegocioId } from "@/modulos/negocio";
import { barrioDeEntrega, buscarZona } from "@/modulos/pedidos/envio";
import type { ReparacionNuevaDatos } from "./esquemas";
import { puedePresupuestarse, quedoSinArreglo, textoReparacion } from "./estados";
import { leerItems } from "./presupuesto";

/**
 * Solicitud y seguimiento públicos de reparaciones. El precio sale siempre de la base. A diferencia de
 * un pedido, se puede pedir fuera de horario: nadie tiene que prepararlo en el momento.
 */

export const LIMITES_REPARACIONES = { porCelularPorHora: 5, solicitadasPorCelular: 3, porIpPorMinuto: 10, fallosSeguimientoPorIpPorMinuto: 30 };
const INTENTOS_CODIGO = 5;

const porSolicitud = (businessId: NegocioId, clientRequestId: string) =>
  db.repair.findUnique({ where: { businessId_clientRequestId: { businessId, clientRequestId } } });

const resumen = (r: { publicCode: string; publicToken: string; status: string; totalCents: number }) => ({
  code: r.publicCode,
  token: r.publicToken,
  status: r.status,
  totalCents: r.totalCents,
});
export type ReparacionCreada = ReturnType<typeof resumen>;

export async function crearReparacion(params: { slug: string; datos: ReparacionNuevaDatos; ip: string | null; ahora?: Date }): Promise<{
  reparacion: ReparacionCreada;
  repetida: boolean;
  businessId: NegocioId;
}> {
  const ahora = params.ahora ?? new Date();
  const { datos } = params;
  const negocio = await obtenerNegocioPorSlug(params.slug);
  if (!negocio) throw noEncontrado("No encontramos este negocio.");
  const businessId = negocio.id;

  const anterior = await porSolicitud(businessId, datos.clientRequestId);
  if (anterior) return { reparacion: resumen(anterior), repetida: true, businessId };

  if (!negocio.repairsEnabled) throw new AppError("REPAIRS_DISABLED", "Este local no toma reparaciones.");
  if (negocio.suspendedAt) throw new AppError("NOT_ACCEPTING_ORDERS", MENSAJE_SUSPENDIDO);
  if (!negocio.acceptingOrders) throw new AppError("NOT_ACCEPTING_ORDERS", negocio.pauseMessage ?? "El local pausó las solicitudes por un rato.");
  const aDomicilio = datos.intake === "HOME_PICKUP";
  if (aDomicilio && !negocio.deliveryEnabled) throw new AppError("DELIVERY_DISABLED", "El local no está retirando equipos a domicilio. Podés llevarlo vos.");

  const claveIp = params.ip ? `reparacion-ip:${params.ip}` : null;
  if (claveIp && (await superaLimite([{ key: claveIp, limit: LIMITES_REPARACIONES.porIpPorMinuto, windowMin: 1 }], ahora))) {
    throw new AppError("RATE_LIMITED", "Demasiadas solicitudes seguidas. Esperá un minuto y probá de nuevo.");
  }
  const customerPhone = datos.customer.phone;
  const [ultimaHora, solicitadas] = await Promise.all([
    db.repair.count({ where: { businessId, customerPhone, createdAt: { gt: new Date(ahora.getTime() - 3_600_000) } } }),
    db.repair.count({ where: { businessId, customerPhone, status: "REQUESTED" } }),
  ]);
  if (ultimaHora >= LIMITES_REPARACIONES.porCelularPorHora || solicitadas >= LIMITES_REPARACIONES.solicitadasPorCelular) {
    throw new AppError("RATE_LIMITED", "Ya tenés varias solicitudes sin recibir. Si necesitás algo más, escribile al local.");
  }

  const ids = datos.services.map((s) => s.id);
  const vigentes = new Map((await db.repairService.findMany({ where: { businessId, id: { in: ids }, isActive: true, archivedAt: null } })).map((s) => [s.id, s]));
  const cambiados = datos.services.filter((s) => vigentes.get(s.id)?.priceCents !== s.expectedCents);
  if (cambiados.length) {
    throw new AppError("MENU_CHANGED", "Cambió el precio o la disponibilidad de un trabajo. Revisá el presupuesto y volvé a enviarlo.", {
      details: cambiados.map((s) => ({ serviceId: s.id, newCents: vigentes.get(s.id)?.priceCents ?? null })),
    });
  }
  const trabajos = ids.map((id) => vigentes.get(id)!);
  const subtotalCents = sumarCentavos(trabajos.map((t) => t.priceCents));
  // Con envío por zona, el barrio y el costo salen de la lista del local, igual que en un pedido.
  const zona = aDomicilio ? buscarZona(negocio.deliveryZones, { neighborhood: datos.address?.neighborhood }) : null;
  if (aDomicilio && negocio.deliveryZones.length > 0 && !zona) {
    throw new AppError("VALIDATION_ERROR", "El local no retira equipos en ese barrio.", { fields: { "address.neighborhood": "Elegí un barrio de la lista." } });
  }
  const pickupFeeCents = aDomicilio ? (zona?.feeCents ?? negocio.deliveryFeeCents) : 0;

  for (let intento = 1; ; intento++) {
    try {
      const creada = await db.$transaction(async (tx) => {
        const r = await tx.repair.create({
          data: {
            businessId,
            businessDate: new Date(`${fechaDeNegocio(ahora, negocio.timezone)}T00:00:00Z`),
            publicCode: generarCodigoCorto(),
            publicToken: generarTokenPublico(),
            clientRequestId: datos.clientRequestId,
            deviceType: datos.deviceType,
            deviceBrand: datos.deviceBrand,
            deviceModel: datos.deviceModel,
            fault: datos.fault,
            details: datos.details,
            intake: datos.intake,
            customerName: datos.customer.name,
            customerPhone,
            ...(aDomicilio &&
              datos.address && {
                addressStreet: datos.address.street,
                addressNeighborhood: barrioDeEntrega(negocio.deliveryZones, zona, datos.address.neighborhood),
                addressReference: datos.address.reference,
              }),
            subtotalCents,
            pickupFeeCents,
            diagnosisFeeCents: datos.diagnosis ? negocio.diagnosisFeeCents : 0,
            totalCents: subtotalCents + pickupFeeCents,
            createdAt: ahora,
          },
        });
        if (trabajos.length) {
          await tx.repairItem.createMany({ data: trabajos.map((t, position) => ({ businessId, repairId: r.id, serviceId: t.id, name: t.name, priceCents: t.priceCents, position })) });
        }
        await tx.repairStatusHistory.create({ data: { businessId, repairId: r.id, toStatus: "REQUESTED", createdAt: ahora } });
        return r;
      });
      if (claveIp) await registrarEventos([claveIp], ahora);
      return { reparacion: resumen(creada), repetida: false, businessId };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      // Dos envíos iguales en paralelo, o el código corto ya se usó hoy.
      const ganadora = await porSolicitud(businessId, datos.clientRequestId);
      if (ganadora) return { reparacion: resumen(ganadora), repetida: true, businessId };
      if (intento >= INTENTOS_CODIGO) throw error;
    }
  }
}

/** Seguimiento con el token. Sin nombre, teléfono, dirección ni lo que escribió el cliente. */
export async function obtenerSeguimientoReparacion(slug: string, token: string, ip: string | null, ahora = new Date()) {
  const encontrada = await buscar(slug, token);
  if (encontrada || !ip) return encontrada;
  // Misma cuenta que los pedidos: probar tokens de los dos lados suma al mismo tope.
  const clave = `seguimiento-ip:${ip}`;
  await registrarEventos([clave], ahora);
  if (await superaLimite([{ key: clave, limit: LIMITES_REPARACIONES.fallosSeguimientoPorIpPorMinuto + 1, windowMin: 1 }], ahora)) {
    throw new AppError("RATE_LIMITED", "Demasiadas consultas seguidas. Esperá un minuto y probá de nuevo.");
  }
  return null;
}

async function buscar(slug: string, token: string) {
  if (!FORMATO_TOKEN_PUBLICO.test(token)) return null;
  const r = await db.repair.findUnique({
    where: { publicToken: token },
    include: { business: { select: { slug: true, name: true, address: true, whatsappE164: true, repairWarrantyDays: true } }, items: { orderBy: { position: "asc" } } },
  });
  if (!r || r.business.slug !== slug) return null;
  const sinArreglo = quedoSinArreglo(r);
  return {
    code: r.publicCode,
    status: r.status,
    mensaje: textoReparacion(r.status, r.intake, r.quoteStatus && { status: r.quoteStatus, sinArreglo }),
    deviceType: r.deviceType,
    deviceBrand: r.deviceBrand,
    deviceModel: r.deviceModel,
    intake: r.intake,
    items: r.items.map((i) => ({ name: i.name, priceCents: i.priceCents })),
    pickupFeeCents: r.pickupFeeCents,
    totalCents: r.totalCents,
    diagnosisFeeCents: r.diagnosisFeeCents,
    /** Solo mientras espera respuesta: una vez aceptado, los trabajos ya están en `items`. */
    quote: r.quoteStatus === "PENDING" && r.quotedAt && puedePresupuestarse(r.status) ? { items: leerItems(r.quoteItems), note: r.quoteNote, quotedAt: r.quotedAt.toISOString() } : null,
    quoteStatus: r.quoteStatus,
    warrantyUntil: r.warrantyUntil?.toISOString().slice(0, 10) ?? null,
    /** Lo que ofrece hoy el local, para mostrarlo antes de la entrega. */
    warrantyDays: r.business.repairWarrantyDays,
    createdAt: r.createdAt.toISOString(),
    negocio: { name: r.business.name, address: r.business.address, whatsappE164: r.business.whatsappE164 },
  };
}
export type SeguimientoReparacion = NonNullable<Awaited<ReturnType<typeof buscar>>>;
