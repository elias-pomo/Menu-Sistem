import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITIO } from "@/componentes/sitio/metadatos";
import { RUBROS } from "@/componentes/sitio/rubros";
import { listarParaBuscadores } from "@/modulos/negocio";

/** Las páginas del sitio y los menús de los locales reales. Un local nuevo aparece solo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // el build no depende de la base
  const locales = await listarParaBuscadores();
  return [
    ...["", ...RUBROS.map((r) => `/menu-digital/${r.ruta}`), "/ayuda", "/ayuda/clientes"].map((ruta) => ({ url: SITIO + ruta })),
    ...locales.map((l) => ({ url: `${SITIO}/${l.slug}`, lastModified: l.updatedAt })),
  ];
}
