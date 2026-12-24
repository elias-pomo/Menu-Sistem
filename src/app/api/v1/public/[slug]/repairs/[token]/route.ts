import { noEncontrado } from "@/lib/errores";
import { ipDe, manejar } from "@/lib/http";
import { obtenerSeguimientoReparacion } from "@/modulos/reparaciones";

/** Estado de la reparación con el token de seguimiento. 404 uniforme; 429 si una IP falla mucho. */
export async function GET(request: Request, { params }: RouteContext<"/api/v1/public/[slug]/repairs/[token]">) {
  return manejar(async () => {
    const { slug, token } = await params;
    const repair = await obtenerSeguimientoReparacion(slug, token, ipDe(request));
    if (!repair) throw noEncontrado("No encontramos esta reparación.");
    return Response.json({ repair }, { headers: { "Cache-Control": "no-store" } });
  });
}
