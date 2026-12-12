import { manejar, verificarEscritura } from "@/lib/http";
import { salirDePlataforma } from "@/modulos/plataforma";

export async function POST(request: Request) {
  return manejar(async () => {
    verificarEscritura(request);
    await salirDePlataforma();
    return Response.json({ ok: true });
  });
}
