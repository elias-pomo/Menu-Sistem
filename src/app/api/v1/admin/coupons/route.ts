import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { crearCupon, CuponNuevo } from "@/modulos/cupones";

export async function POST(request: Request) {
  return manejar(async () => {
    const sesion = await requerirRol("MANAGER");
    return Response.json({ coupon: await crearCupon(sesion, await leerCuerpo(request, CuponNuevo)) }, { status: 201 });
  });
}
