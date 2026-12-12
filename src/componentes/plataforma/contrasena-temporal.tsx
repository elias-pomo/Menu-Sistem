"use client";

import { useState } from "react";
import { claseBotonSuave } from "./piezas";

/** Datos de ingreso que se muestran una sola vez, con un botón para copiarlos y pasarlos por WhatsApp. */
export function ContrasenaTemporal({ email, contrasena, nombreLocal }: { email: string; contrasena: string; nombreLocal: string }) {
  const [copiado, setCopiado] = useState(false);
  const panel = typeof window === "undefined" ? "/admin" : `${window.location.origin}/admin`;
  const mensaje = `Tus datos para entrar al panel de ${nombreLocal}:\n${panel}\nEmail: ${email}\nContraseña temporal: ${contrasena}\nCambiala desde Ajustes, en Mi contraseña.`;
  return (
    <div role="status" className="rounded-2xl border-2 border-dashed border-pf-sello/50 bg-white p-5">
      <p className="font-semibold">Datos de ingreso de {email}</p>
      <p className="mt-1 text-sm text-pf-suave">La contraseña se muestra solo esta vez. Pasásela al usuario y pedile que la cambie.</p>
      <p className="mt-4 text-sm text-pf-suave">Contraseña temporal</p>
      <p className="pf-titulo select-all text-3xl font-semibold tracking-wide text-pf-sello">{contrasena}</p>
      <button
        type="button"
        className={`${claseBotonSuave} mt-4`}
        onClick={async () => {
          await navigator.clipboard.writeText(mensaje).catch(() => {});
          setCopiado(true);
        }}
      >
        {copiado ? "Copiado" : "Copiar mensaje para enviar"}
      </button>
    </div>
  );
}
