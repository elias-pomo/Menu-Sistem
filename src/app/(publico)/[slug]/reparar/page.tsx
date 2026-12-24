import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioReparacion } from "@/componentes/menu/formulario-reparacion";
import { obtenerMenuPublico } from "@/modulos/menu";
import { esDeMuestra } from "@/modulos/negocio";
import { CargandoMenu } from "../cargando";

export async function generateMetadata({ params }: PageProps<"/[slug]/reparar">): Promise<Metadata> {
  const menu = await obtenerMenuPublico((await params).slug);
  if (!menu?.repairs) return { title: "No encontrado" };
  const { name, slug } = menu.business;
  return { title: { absolute: `Reparar mi equipo · ${name}` }, alternates: { canonical: `/${slug}/reparar` }, ...(esDeMuestra(slug) && { robots: { index: false } }) };
}

export default function PaginaReparar({ params }: PageProps<"/[slug]/reparar">) {
  return (
    <Suspense fallback={<CargandoMenu />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/[slug]/reparar">["params"] }) {
  const menu = await obtenerMenuPublico((await params).slug);
  if (!menu?.repairs) notFound();
  return <FormularioReparacion negocio={menu.business} trabajos={menu.repairs} />;
}
