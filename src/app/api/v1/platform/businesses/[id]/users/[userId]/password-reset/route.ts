import { manejar, verificarOrigen } from "@/lib/http";
import { blanquearContrasena, requerirAdmin } from "@/modulos/plataforma";

/** Soporte: contraseña temporal nueva para un usuario del local. Solo viaja en esta respuesta. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/platform/businesses/[id]/users/[userId]/password-reset">) {
  return manejar(async () => {
    verificarOrigen(request);
    const admin = await requerirAdmin();
    const { id, userId } = await params;
    const { email, contrasenaTemporal } = await blanquearContrasena(admin, id, userId);
    return Response.json({ email, temporaryPassword: contrasenaTemporal }, { headers: { "Cache-Control": "no-store" } });
  });
}
