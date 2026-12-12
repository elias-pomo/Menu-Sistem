import type { Metadata } from "next";
import Link from "next/link";
import { NuevoLocal } from "@/componentes/plataforma/nuevo-local";
import { sesionDePaginaPlataforma } from "@/modulos/plataforma";

export const metadata: Metadata = { title: "Nuevo local" };

export default async function PaginaNuevoLocal() {
  await sesionDePaginaPlataforma();
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/plataforma" className="text-sm font-medium text-pf-suave hover:text-pf-tinta">
        ← Locales
      </Link>
      <h1 className="pf-titulo mt-3 text-3xl font-semibold">Nuevo local</h1>
      <p className="mt-1 text-pf-suave">Se crea con horario de 11 a 23 todos los días y el menú vacío. El dueño lo completa desde su panel.</p>
      <NuevoLocal />
    </div>
  );
}
