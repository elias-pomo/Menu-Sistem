/* eslint-disable @next/next/no-img-element -- la luz ya viene liviana; el optimizador no suma nada acá */
import type { CSSProperties } from "react";
import { BAUTY } from "./logos/bauty";
import { HAWKENS } from "./logos/hawkens";
import type { LogoEnPiezas } from "./logos/tipos";

/** Portada propia de un local en el estilo Plancha: su logo, en piezas que se arman, y la foto de sus platos. */
export type Portada = {
  logo: LogoEnPiezas;
  luz: string;
  /** Primero el fondo; después cada plato con su lugar sobre él, en pixeles del fondo. */
  escena: { foto: string; w: number; h: number; x: number; y: number }[];
};

const PORTADA_BAUTY: Portada = {
  logo: BAUTY,
  luz: "/marcas/bauty/resplandor.webp",
  escena: [
    { foto: "/marcas/bauty/bandeja.webp", w: 1134, h: 777, x: 0, y: 0 },
    { foto: "/marcas/bauty/bandeja-sandwich.webp", w: 613, h: 399, x: 493, y: 129 },
    { foto: "/marcas/bauty/bandeja-burger.webp", w: 549, h: 557, x: 39, y: 28 },
  ],
};

const PORTADA_HAWKENS: Portada = {
  logo: HAWKENS,
  luz: "/marcas/hawkens/resplandor.webp",
  escena: [
    { foto: "/marcas/hawkens/plancha.webp", w: 1134, h: 756, x: 0, y: 0 },
    { foto: "/marcas/hawkens/milanesa.webp", w: 620, h: 385, x: 496, y: 207 },
    { foto: "/marcas/hawkens/hamburguesa.webp", w: 520, h: 548, x: 62, y: 58 },
  ],
};

const PORTADAS: Record<string, Portada> = { "bauty-burger": PORTADA_BAUTY, "hawkens-food": PORTADA_HAWKENS };

export const LOCALES_CON_PORTADA = Object.keys(PORTADAS);

export const portadaDe = (slug: string): Portada | null => PORTADAS[slug] ?? null;

const pct = (parte: number, total: number) => `${Math.round((parte / total) * 1e5) / 1e3}%`;

/** El logo en reposo; dentro de `.precarga` las mismas piezas entran animadas (tiempos en globals.css). */
export function LogoCartel({ portada }: { portada: Portada }) {
  const { cuadro, hoja, piezas } = portada.logo;
  const cuenta: Record<string, number> = {};
  // Las letras del nombre entran en el mismo tiempo, sean cuatro u ocho.
  const paso = `${Math.round(400 / piezas.filter(([g]) => g === "nombre").length)}ms`;
  return (
    <span className="logo-cartel" aria-hidden style={{ "--hoja": `url("${hoja.url}")`, "--paso": paso } as CSSProperties}>
      <img src={portada.luz} alt="" className="lc-luz" />
      <span className="lc-disco" />
      {piezas.map(([grupo, x, y, w, h, hx, hy], i) => {
        const n = (cuenta[grupo] = (cuenta[grupo] ?? -1) + 1);
        const lugar = {
          "--n": n,
          left: pct(x, cuadro.w),
          top: pct(y, cuadro.h),
          width: pct(w, cuadro.w),
          height: pct(h, cuadro.h),
          backgroundSize: `${pct(hoja.w, w)} ${pct(hoja.h, h)}`,
          backgroundPosition: `${pct(hx, hoja.w - w)} ${pct(hy, hoja.h - h)}`,
        };
        return <span key={i} className="lc-pieza" data-g={grupo} style={lugar as CSSProperties} />;
      })}
    </span>
  );
}
