import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CuponesPanel } from "@/componentes/panel/cupones-panel";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";
import { listarCupones } from "@/modulos/cupones";
import { fechaDeNegocio, obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: "Cupones" };

export default function PaginaCupones() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await connection();
  const sesion = await sesionDePagina();
  if (!tieneRolMinimo(sesion.role, "MANAGER")) redirect("/admin/ajustes");
  const [cupones, negocio] = await Promise.all([listarCupones(sesion), obtenerNegocio(sesion.businessId)]);
  return <CuponesPanel cupones={cupones} hoy={fechaDeNegocio(new Date(), negocio!.timezone)} />;
}
