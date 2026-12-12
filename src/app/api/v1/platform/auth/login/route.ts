import { z } from "zod";
import { ipDe, leerCuerpo, manejar } from "@/lib/http";
import { guardarCookiePlataforma, iniciarSesionPlataforma } from "@/modulos/plataforma";

const Login = z.object({
  email: z.string().trim().min(3, "Ingresá tu email.").max(254),
  password: z.string().min(1, "Ingresá tu contraseña.").max(200),
});

/** Ingreso a la plataforma. Mensaje genérico ante cualquier error de credenciales. */
export async function POST(request: Request) {
  return manejar(async () => {
    const { email, password } = await leerCuerpo(request, Login);
    const { token } = await iniciarSesionPlataforma({ email, password, ip: ipDe(request), userAgent: request.headers.get("user-agent") });
    await guardarCookiePlataforma(token);
    return Response.json({ ok: true });
  });
}
