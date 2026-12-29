import type { Metadata } from "next";
import { Suspense } from "react";
import { AjustesImpresora } from "@/componentes/panel/ajustes-impresora";
import { sesionDePagina } from "@/modulos/autenticacion";
import { obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: "Impresora" };

/** La impresora se configura en cada dispositivo: cualquiera del personal puede hacerlo en el suyo. */
export default function PaginaImpresora() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await sesionDePagina();
  return <AjustesImpresora local={(await obtenerNegocio(sesion.businessId))?.name ?? ""} />;
}
