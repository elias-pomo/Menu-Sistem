import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { AvanceReparacion, avanzarReparacion } from "@/modulos/reparaciones";

/** Pasar la reparación al paso siguiente. 409 si otro usuario ya la cambió. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/admin/repairs/[id]/advance">) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    const { expectedStatus } = await leerCuerpo(request, AvanceReparacion);
    return Response.json({ repair: await avanzarReparacion(sesion, (await params).id, expectedStatus) });
  });
}
