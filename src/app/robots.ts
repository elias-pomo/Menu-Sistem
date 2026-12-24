import type { MetadataRoute } from "next";
import { SITIO } from "@/componentes/sitio/metadatos";

/** El panel, los carritos y los seguimientos se sacan con `noindex` en cada página: acá bloqueados, Google no lo leería. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITIO}/sitemap.xml` };
}
