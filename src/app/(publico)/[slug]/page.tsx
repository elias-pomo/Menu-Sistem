import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MenuNegocio } from "@/componentes/menu/menu-negocio";
import { obtenerMenuPublico } from "@/modulos/menu";
import { esDeMuestra } from "@/modulos/negocio";
import { CargandoMenu } from "./cargando";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const menu = await obtenerMenuPublico((await params).slug);
  if (!menu) return { title: "Negocio no encontrado" };
  const { name, slug, address } = menu.business;
  const title = menu.repairs ? `${name}: catálogo y servicio técnico` : `${name}: menú y pedidos online`;
  const description = `${menu.repairs ? "Mirá los accesorios, pedí una reparación y seguila desde el celular." : "Mirá el menú con precios y hacé tu pedido desde el celular."}${address ? ` ${address}.` : ""}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${slug}` },
    ...(esDeMuestra(slug) && { robots: { index: false } }),
    openGraph: { type: "website", locale: "es_AR", siteName: name, url: `/${slug}`, title, description },
    twitter: { card: "summary_large_image" },
  };
}

export default function PaginaMenu({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<CargandoMenu />}>
      <Menu params={params} />
    </Suspense>
  );
}

async function Menu({ params }: { params: PageProps<"/[slug]">["params"] }) {
  const menu = await obtenerMenuPublico((await params).slug);
  if (!menu) notFound();
  return <MenuNegocio menu={menu} />;
}
