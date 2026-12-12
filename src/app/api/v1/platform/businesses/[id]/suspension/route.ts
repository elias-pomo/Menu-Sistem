import { leerCuerpo, manejar } from "@/lib/http";
import { cambiarSuspension, requerirAdmin, Suspension } from "@/modulos/plataforma";

/** Suspender o reactivar un local. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/platform/businesses/[id]/suspension">) {
  return manejar(async () => {
    const admin = await requerirAdmin();
    const { suspended, reason } = await leerCuerpo(request, Suspension);
    await cambiarSuspension(admin, (await params).id, suspended, reason ?? null);
    return Response.json({ ok: true });
  });
}
