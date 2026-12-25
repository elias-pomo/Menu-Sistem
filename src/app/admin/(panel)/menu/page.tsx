import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminMenu } from "@/componentes/panel/admin-menu";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";
import { listarMenuAdmin } from "@/modulos/menu";
import { obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: "Menú" };

export default function PaginaMenu() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando el menú…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await sesionDePagina();
  const [{ categorias, grupos }, negocio] = await Promise.all([listarMenuAdmin(sesion), obtenerNegocio(sesion.businessId)]);
  return (
    <AdminMenu
      titulo={negocio?.repairsEnabled ? "Productos" : "Menú"}
      puedeEditar={tieneRolMinimo(sesion.role, "MANAGER")}
      grupos={grupos.map((g) => ({ id: g.id, name: g.name }))}
      categorias={categorias.map((c) => ({
        id: c.id,
        name: c.name,
        imageUrl: c.imageUrl,
        isActive: c.isActive,
        products: c.products.map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
          priceCents: p.priceCents,
          saleUnit: p.saleUnit,
          isActive: p.isActive,
          isSoldOut: p.isSoldOut,
          stock: p.stock,
          imageUrl: p.imageUrl,
          grupos: p.optionGroups.length,
        })),
      }))}
    />
  );
}
