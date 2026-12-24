import { leerCuerpo, manejar, verificarOrigen } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { archivarTrabajo, editarTrabajo, TrabajoCambios } from "@/modulos/reparaciones";

export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/admin/repair-services/[id]">) {
  return manejar(async () => {
    const sesion = await requerirRol("MANAGER");
    return Response.json({ service: await editarTrabajo(sesion, (await params).id, await leerCuerpo(request, TrabajoCambios)) });
  });
}

/** Archiva el trabajo: las reparaciones hechas conservan su copia. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/v1/admin/repair-services/[id]">) {
  return manejar(async () => {
    verificarOrigen(request);
    await archivarTrabajo(await requerirRol("MANAGER"), (await params).id);
    return Response.json({ ok: true });
  });
}
