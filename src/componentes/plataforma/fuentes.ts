import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";

/** Tipografías de la plataforma, servidas desde el propio sitio (la CSP no cambia). */
const titulo = Bricolage_Grotesque({ subsets: ["latin"], variable: "--fuente-pf-titulo", display: "swap" });
const cuerpo = Instrument_Sans({ subsets: ["latin"], variable: "--fuente-pf-cuerpo", display: "swap" });

export const fuentesPlataforma = `${titulo.variable} ${cuerpo.variable}`;
