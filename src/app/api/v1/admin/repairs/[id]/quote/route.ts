import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { enviarPresupuesto, PresupuestoNuevo } from "@/modulos/reparaciones";

/** Mandar (o reemplazar) el presupuesto de una reparación. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/admin/repairs/[id]/quote">) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    return Response.json({ repair: await enviarPresupuesto(sesion, (await params).id, await leerCuerpo(request, PresupuestoNuevo)) });
  });
}
