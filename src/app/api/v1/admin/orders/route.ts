import { AppError } from "@/lib/errores";
import { leerCuerpo, manejar } from "@/lib/http";
import { requerirRol } from "@/modulos/autenticacion";
import { crearPedidoManual, listarPedidosPanel, PedidoManual } from "@/modulos/pedidos";

/**
 * Pedidos del panel. Sin `since`: activos y terminados del día. Con `since` (el cursor de la
 * respuesta anterior): solo los que cambiaron. Es la consulta del polling (ADR-005).
 */
export async function GET(request: Request) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    const since = new URL(request.url).searchParams.get("since");
    const desde = since ? new Date(since) : null;
    if (desde && Number.isNaN(desde.getTime())) throw new AppError("VALIDATION_ERROR", "Cursor inválido.", { fields: { since: "Fecha inválida." } });
    return Response.json(await listarPedidosPanel(sesion, desde), { headers: { "Cache-Control": "no-store" } });
  });
}

/** Pedido cargado por el personal (WhatsApp, teléfono o mostrador). 200 si el mismo envío ya lo había creado. */
export async function POST(request: Request) {
  return manejar(async () => {
    const sesion = await requerirRol("STAFF");
    const { pedido, repetido } = await crearPedidoManual(sesion, await leerCuerpo(request, PedidoManual));
    return Response.json({ order: pedido }, { status: repetido ? 200 : 201 });
  });
}
