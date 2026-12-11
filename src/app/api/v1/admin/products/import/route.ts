import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { Importacion, importarProductos } from "@/modulos/menu";

/** Importar productos desde una planilla; con `soloRevisar` devuelve el resumen sin guardar. */
export async function POST(request: Request) {
  return manejar(async () => {
    const sesion = await requerirRol("MANAGER");
    const resumen = await importarProductos(sesion, await leerCuerpo(request, Importacion));
    return Response.json({ resumen });
  });
}
