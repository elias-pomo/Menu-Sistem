import type { NextConfig } from "next";

const desarrollo = process.env.NODE_ENV === "development";
// Las previews de Vercel inyectan la barra de comentarios desde vercel.live.
const vercelLive = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

const ORIGENES_GA = " https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com";

/**
 * CSP sin nonces (sección 17 del plan): el menú público usa prerender parcial con `cacheComponents` y un
 * nonce obligaría a renderizar todo por solicitud. Next mete scripts en línea para el payload de RSC,
 * así que `script-src` necesita 'unsafe-inline'; React escapa todo lo que se muestra y el único
 * `dangerouslySetInnerHTML` son los datos para buscadores del sitio, con textos nuestros. Lo que sí se cierra: orígenes de scripts, conexiones, imágenes (solo
 * Vercel Blob y el mapa de OpenStreetMap), formularios, `<base>`, plugins y marcos. Google Analytics solo se permite en las páginas del
 * sitio (landing, rubros y manual), nunca en los menús ni en el panel.
 */
const politica = (analytics: boolean) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}${vercelLive}${analytics ? " https://www.googletagmanager.com" : ""}`,
  "style-src 'self' 'unsafe-inline'", // atributos style del color del local y las barras de métricas
  `img-src 'self' blob: data: https://*.public.blob.vercel-storage.com https://tile.openstreetmap.org${analytics ? ORIGENES_GA : ""}`,
  "font-src 'self'",
  `connect-src 'self'${vercelLive}${analytics ? ORIGENES_GA : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  `frame-src ${vercelLive ? vercelLive.trim() : "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Fotos y logos que suben los locales (Vercel Blob). Sus URLs no cambian nunca: caché larga.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/negocios/**" }],
    qualities: [75],
    minimumCacheTTL: 2_678_400,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: politica(false) },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      // La última regla que coincide manda.
      ...["/", "/ayuda/:path*", "/menu-digital/:path*"].map((source) => ({ source, headers: [{ key: "Content-Security-Policy", value: politica(true) }] })),
      {
        // El navegador tiene que ver siempre la última versión del service worker del panel.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
