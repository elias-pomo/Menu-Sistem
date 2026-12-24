import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { crearTrabajo, TrabajoNuevo } from "@/modulos/reparaciones";

export async function POST(request: Request) {
  return manejar(async () => {
    const sesion = await requerirRol("MANAGER");
    return Response.json({ service: await crearTrabajo(sesion, await leerCuerpo(request, TrabajoNuevo)) }, { status: 201 });
  });
}
