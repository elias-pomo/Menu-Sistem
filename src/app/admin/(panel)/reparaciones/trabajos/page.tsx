import type { Metadata } from "next";
import { Suspense } from "react";
import { TrabajosTaller } from "@/componentes/panel/trabajos-taller";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";
import { listarTrabajos } from "@/modulos/reparaciones";

export const metadata: Metadata = { title: "Trabajos y precios" };

export default function PaginaTrabajos() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await sesionDePagina();
  return <TrabajosTaller trabajos={await listarTrabajos(sesion)} puedeEditar={tieneRolMinimo(sesion.role, "MANAGER")} />;
}
