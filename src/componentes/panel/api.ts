"use client";

/** Llamadas del panel (y de la plataforma) a la API con el formato de error único de la API. */

export class ErrorApi extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly status = 0,
  ) {
    super(message);
  }
}

export async function llamarApi<T = unknown>(metodo: "GET" | "POST" | "PATCH" | "DELETE", url: string, cuerpo?: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("NETWORK", "No hay conexión. Probá de nuevo.");
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const error = datos?.error;
    // Sesión vencida: recarga completa al ingreso, para no dejar datos del panel en memoria. En el
    // ingreso mismo, un 401 son datos incorrectos y se muestran ahí.
    // La plataforma usa el mismo ayudante, con su propio ingreso.
    const ingreso = window.location.pathname.startsWith("/plataforma") ? "/plataforma/ingresar" : "/admin/ingresar";
    if (respuesta.status === 401 && window.location.pathname !== ingreso) {
      // Recarga completa a propósito: no quedan datos en memoria.
      window.location.assign(ingreso);
    }
    throw new ErrorApi(error?.code ?? "INTERNAL_ERROR", error?.message ?? "Ocurrió un error.", error?.fields, respuesta.status);
  }
  return datos as T;
}
