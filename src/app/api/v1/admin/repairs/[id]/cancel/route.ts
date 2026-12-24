import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { CancelacionReparacion, cancelarReparacion } from "@/modulos/reparaciones";

export async function POST(request: Request, { params }: RouteContext<"/api/v1/admin/repairs/[id]/cancel">) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    return Response.json({ repair: await cancelarReparacion(sesion, (await params).id, await leerCuerpo(request, CancelacionReparacion)) });
  });
}
