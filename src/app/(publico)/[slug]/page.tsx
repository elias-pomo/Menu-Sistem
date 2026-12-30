import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MenuNegocio } from "@/componentes/menu/menu-negocio";
import { obtenerMenuPublico } from "@/modulos/menu";
import { esDeMuestra } from "@/modulos/negocio";
import { CargandoMenu } from "./cargando";

/** Locales con su propia imagen al compartir el link; los demás usan la de opengraph-image.tsx. */
const COMPARTIR: Record<string, string> = { "bauty-burger": "/marcas/bauty/compartir.jpg", "hawkens-food": "/marcas/hawkens/compartir.jpg" };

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
    openGraph: { type: "website", locale: "es_AR", siteName: name, url: `/${slug}`, title, description, ...(COMPARTIR[slug] && { images: [{ url: COMPARTIR[slug], width: 1200, height: 630, alt: name, type: "image/jpeg" }] }) },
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
