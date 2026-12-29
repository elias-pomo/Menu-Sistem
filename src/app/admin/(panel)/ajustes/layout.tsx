import { Suspense } from "react";
import { PestanasAjustes } from "@/componentes/panel/pestanas-ajustes";
import { BotonSalir } from "@/componentes/panel/salir";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";

export default function LayoutAjustes({ children }: LayoutProps<"/admin/ajustes">) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="titulo text-[1.9rem]">Ajustes</h1>
        <BotonSalir />
      </div>
      <Suspense fallback={<div className="mb-5 h-11" />}>
        <Pestanas />
      </Suspense>
      {children}
    </section>
  );
}

async function Pestanas() {
  const sesion = await sesionDePagina();
  return <PestanasAjustes esDueno={tieneRolMinimo(sesion.role, "OWNER")} esEncargado={tieneRolMinimo(sesion.role, "MANAGER")} />;
}
