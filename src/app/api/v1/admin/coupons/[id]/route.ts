import { leerCuerpo, manejar, verificarOrigen } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { activarCupon, archivarCupon, CuponCambios } from "@/modulos/cupones";

/** Activar o desactivar. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/v1/admin/coupons/[id]">) {
  return manejar(async () => {
    const sesion = await requerirRol("MANAGER");
    const { isActive } = await leerCuerpo(request, CuponCambios);
    return Response.json({ coupon: await activarCupon(sesion, (await params).id, isActive) });
  });
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/v1/admin/coupons/[id]">) {
  return manejar(async () => {
    verificarOrigen(request);
    const sesion = await requerirRol("MANAGER");
    await archivarCupon(sesion, (await params).id);
    return Response.json({ ok: true });
  });
}
