import type { Metadata } from "next";
import { Suspense } from "react";
import { AjustesAvisos } from "@/componentes/panel/ajustes-avisos";
import { sesionDePagina } from "@/modulos/autenticacion";
import { clavePublicaPush } from "@/modulos/notificaciones";

export const metadata: Metadata = { title: "Sonido y avisos" };

/** El sonido y los avisos son de cada dispositivo: cualquiera del personal los elige en el suyo. */
export default function PaginaAvisos() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await sesionDePagina();
  return <AjustesAvisos clavePush={clavePublicaPush()} />;
}
