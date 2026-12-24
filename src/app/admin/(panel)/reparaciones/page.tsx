import type { Metadata } from "next";
import { Suspense } from "react";
import { PanelTaller } from "@/componentes/panel/panel-taller";
import { sesionDePagina } from "@/modulos/autenticacion";

export const metadata: Metadata = { title: "Taller" };

export default function PaginaTaller() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando el taller…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await sesionDePagina();
  return <PanelTaller />;
}
