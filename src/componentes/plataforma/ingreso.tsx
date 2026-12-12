"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorApi, llamarApi } from "@/componentes/panel/api";
import { useHidratado } from "@/componentes/use-hidratado";
import { claseBoton, claseCampo } from "./piezas";

export function FormularioIngresoPlataforma() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const hidratado = useHidratado();
  return (
    <form
      method="post"
      className="mt-8 flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        setEnviando(true);
        setError("");
        try {
          await llamarApi("POST", "/api/v1/platform/auth/login", { email: datos.get("email"), password: datos.get("password") });
          router.replace("/plataforma");
          router.refresh();
        } catch (err) {
          setError(err instanceof ErrorApi ? err.message : "Ocurrió un error.");
          setEnviando(false);
        }
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">Email</span>
        <input name="email" type="email" autoComplete="username" required className={claseCampo} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">Contraseña</span>
        <input name="password" type="password" autoComplete="current-password" required className={claseCampo} />
      </label>
      {error && (
        <p role="alert" className="text-sm font-medium text-pf-mal">
          {error}
        </p>
      )}
      <button type="submit" disabled={enviando || !hidratado} className={`${claseBoton} h-12`}>
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}

export function BotonSalir() {
  const hidratado = useHidratado();
  return (
    <button
      type="button"
      disabled={!hidratado}
      className="rounded-lg px-2 py-1 text-sm font-medium text-pf-suave hover:text-pf-tinta"
      onClick={async () => {
        await llamarApi("POST", "/api/v1/platform/auth/logout", {}).catch(() => {});
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa a propósito: no quedan datos en memoria
        window.location.assign("/plataforma/ingresar");
      }}
    >
      Salir
    </button>
  );
}
