import type { CSSProperties, ReactNode } from "react";
import { textoSobre } from "@/lib/color";
import type { EstiloMenu } from "@/modulos/menu/estilos";
import { fondoDe } from "./fondo-local";
import { variablesFuentes } from "./fuentes";

/** Variables de color del negocio, con el texto sobre el color principal calculado por contraste. */
export function estiloNegocio(color: string): CSSProperties {
  return { "--primary": color, "--primary-foreground": textoSobre(color) } as CSSProperties;
}

/**
 * Contenedor de toda pantalla del cliente: aplica el estilo del local (tipografías, fondo y forma,
 * definidos en globals.css por `data-estilo`) y su color. Con `slug`, también el fondo de mosaico del local, si tiene.
 */
export function MarcoMenu({ estilo, color, slug, className = "", children }: { estilo: EstiloMenu; color: string; slug?: string; className?: string; children: ReactNode }) {
  const fondo = slug ? fondoDe(slug) : null;
  const mosaico = fondo ? { "--mosaico": `url("${fondo.url}")`, "--mosaico-ancho": `${fondo.ancho}px`, "--mosaico-opacidad": fondo.opacidad, "--brillo": fondo.brillo } : {};
  return (
    <div data-estilo={estilo} style={{ ...estiloNegocio(color), ...mosaico } as CSSProperties} data-mosaico={fondo ? "" : undefined} className={`${variablesFuentes} min-h-dvh bg-lienzo font-cuerpo text-tinta antialiased ${className}`}>
      {fondo && <div aria-hidden className="mosaico" />}
      {children}
    </div>
  );
}
