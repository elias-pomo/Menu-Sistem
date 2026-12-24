import { Barlow, Bricolage_Grotesque } from "next/font/google";

/** Las mismas letras que la landing de Ecovex Turnos. */
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz"], variable: "--lp-display", display: "swap" });
const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--lp-cuerpo", display: "swap" });

export const fuentesLanding = `${bricolage.variable} ${barlow.variable}`;
