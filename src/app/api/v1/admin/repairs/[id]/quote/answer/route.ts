import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { marcarRespuesta, RespuestaPresupuesto } from "@/modulos/reparaciones";

/** El personal marca lo que el cliente respondió por teléfono, WhatsApp o en el local. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/admin/repairs/[id]/quote/answer">) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    return Response.json({ repair: await marcarRespuesta(sesion, (await params).id, await leerCuerpo(request, RespuestaPresupuesto)) });
  });
}
