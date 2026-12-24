import type { Metadata } from "next";

export const SITIO = "https://pedidos.ecovexapp.com";

/** Título, dirección principal y vista previa al compartir de las páginas que venden Ecovex Pedidos. */
export function metadatosDelSitio({ ruta, titulo, descripcion, imagen = "portada" }: { ruta: string; titulo: string; descripcion: string; imagen?: string }): Metadata {
  const images = [{ url: `/compartir/${imagen}.jpg`, width: 1200, height: 630, alt: titulo }];
  return {
    title: { absolute: titulo },
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: { type: "website", locale: "es_AR", siteName: "Ecovex Pedidos", url: ruta, title: titulo, description: descripcion, images },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images },
  };
}
