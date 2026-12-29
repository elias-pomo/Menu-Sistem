import type { Metadata } from "next";
import { Suspense } from "react";
import { NuevoPedido } from "@/componentes/panel/nuevo-pedido";
import { sesionDePagina } from "@/modulos/autenticacion";
import { obtenerMenuPublico } from "@/modulos/menu";
import { obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: "Nuevo pedido" };

/** El personal carga un pedido de WhatsApp, teléfono o mostrador. */
export default function PaginaNuevoPedido() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando el menú…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const sesion = await sesionDePagina();
  const negocio = await obtenerNegocio(sesion.businessId);
  const menu = negocio && (await obtenerMenuPublico(negocio.slug));
  if (!menu) return null;
  return <NuevoPedido menu={menu} />;
}
