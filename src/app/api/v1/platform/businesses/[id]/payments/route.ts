import { leerCuerpo, manejar } from "@/lib/http";
import { PagoNuevo, registrarPago, requerirAdmin } from "@/modulos/plataforma";

/** Registrar un pago del abono recibido por fuera. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/platform/businesses/[id]/payments">) {
  return manejar(async () => {
    const admin = await requerirAdmin();
    return Response.json(await registrarPago(admin, (await params).id, await leerCuerpo(request, PagoNuevo)), { status: 201 });
  });
}
