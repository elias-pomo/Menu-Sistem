import { leerCuerpo, manejar } from "@/lib/http";
import { AbonoCambios, cambiarAbono, obtenerLocal, requerirAdmin } from "@/modulos/plataforma";

/** Ficha del local para soporte (solo lectura). */
export async function GET(_request: Request, { params }: RouteContext<"/api/v1/platform/businesses/[id]">) {
  return manejar(async () => {
    await requerirAdmin();
    return Response.json(await obtenerLocal((await params).id), { headers: { "Cache-Control": "no-store" } });
  });
}

/** Plan, abono mensual o corrección del "pagado hasta". */
export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/platform/businesses/[id]">) {
  return manejar(async () => {
    const admin = await requerirAdmin();
    await cambiarAbono(admin, (await params).id, await leerCuerpo(request, AbonoCambios));
    return Response.json({ ok: true });
  });
}
