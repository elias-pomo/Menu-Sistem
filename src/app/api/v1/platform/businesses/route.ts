import { leerCuerpo, manejar } from "@/lib/http";
import { crearLocal, listarLocales, LocalNuevo, requerirAdmin } from "@/modulos/plataforma";

/** Todos los locales con su abono y actividad. */
export async function GET() {
  return manejar(async () => {
    await requerirAdmin();
    return Response.json(await listarLocales(), { headers: { "Cache-Control": "no-store" } });
  });
}

/** Alta de un local con su dueño. La contraseña temporal solo viaja en esta respuesta. */
export async function POST(request: Request) {
  return manejar(async () => {
    const admin = await requerirAdmin();
    const { local, dueno } = await crearLocal(admin, await leerCuerpo(request, LocalNuevo));
    return Response.json({ business: local, owner: { email: dueno.email, temporaryPassword: dueno.contrasenaTemporal } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  });
}
