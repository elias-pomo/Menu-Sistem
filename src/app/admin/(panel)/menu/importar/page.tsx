import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ImportarProductos } from "@/componentes/panel/importar-productos";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";
import { listarMenuAdmin } from "@/modulos/menu";

export const metadata: Metadata = { title: "Importar productos" };

export default function PaginaImportar() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await sesionDePagina();
  if (!tieneRolMinimo(sesion.role, "MANAGER")) redirect("/admin/menu");
  const { categorias } = await listarMenuAdmin(sesion);
  return (
    <ImportarProductos
      catalogo={categorias.flatMap((c) =>
        c.products.map((p) => ({ code: p.code, name: p.name, category: c.name, priceCents: p.priceCents, saleUnit: p.saleUnit, description: p.description })),
      )}
    />
  );
}
