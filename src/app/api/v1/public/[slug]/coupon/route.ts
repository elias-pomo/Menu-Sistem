import { ipDe, leerCuerpo, manejar } from "@/lib/http";
import { ConsultaCupon, consultarCupon } from "@/modulos/cupones";

/** Probar un cupón antes de confirmar. El descuento definitivo lo calcula el servidor al crear el pedido. */
export async function POST(request: Request, { params }: RouteContext<"/api/v1/public/[slug]/coupon">) {
  return manejar(async () => {
    const datos = await leerCuerpo(request, ConsultaCupon);
    return Response.json({ coupon: await consultarCupon({ ...datos, slug: (await params).slug, ip: ipDe(request) }) });
  });
}
