import { after } from "next/server";
import { ipDe, leerCuerpo, manejar } from "@/lib/http";
import { avisarReparacionNueva } from "@/modulos/notificaciones";
import { crearReparacion, nombreEquipo, ReparacionNueva } from "@/modulos/reparaciones";

/** Pedir una reparación. 201 con código y token; 200 si el mismo `clientRequestId` ya la había creado. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/public/[slug]/repairs">) {
  return manejar(async () => {
    const datos = await leerCuerpo(request, ReparacionNueva);
    const { reparacion, repetida, businessId } = await crearReparacion({ slug: (await params).slug, datos, ip: ipDe(request) });
    if (!repetida) {
      after(() => avisarReparacionNueva(businessId, { code: reparacion.code, equipo: nombreEquipo(datos), customerName: datos.customer.name, totalCents: datos.diagnosis ? null : reparacion.totalCents }));
    }
    return Response.json({ repair: reparacion }, { status: repetida ? 200 : 201 });
  });
}
