import { after } from "next/server";
import { noEncontrado } from "@/lib/errores";
import { ipDe, leerCuerpo, manejar } from "@/lib/http";
import { avisarRespuestaPresupuesto } from "@/modulos/notificaciones";
import { nombreEquipo, obtenerSeguimientoReparacion, responderPresupuestoDelCliente, RespuestaPresupuesto } from "@/modulos/reparaciones";

/** El cliente acepta o rechaza el presupuesto desde el seguimiento. Repetir la misma respuesta no hace nada. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/public/[slug]/repairs/[token]/quote">) {
  return manejar(async () => {
    const { slug, token } = await params;
    const datos = await leerCuerpo(request, RespuestaPresupuesto);
    // Pasa por el seguimiento primero: ahí se cuentan los intentos con links inventados.
    if (!(await obtenerSeguimientoReparacion(slug, token, ipDe(request)))) throw noEncontrado("No encontramos esta reparación.");
    const { cambio, businessId, ...r } = await responderPresupuestoDelCliente(slug, token, datos);
    if (cambio) after(() => avisarRespuestaPresupuesto(businessId, { code: r.code, equipo: nombreEquipo(r), aprobado: datos.approve }));
    return Response.json({ repair: await obtenerSeguimientoReparacion(slug, token, null) }, { headers: { "Cache-Control": "no-store" } });
  });
}
