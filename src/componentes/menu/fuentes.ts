import { Alfa_Slab_One, Archivo, Barlow, Bowlby_One, Caprasimo, DynaPuff, Figtree, Gabarito, Instrument_Sans, Newsreader, Schibsted_Grotesk, Yellowtail, Young_Serif } from "next/font/google";

/**
 * Tipografías del menú público. Se sirven desde el propio sitio (next/font), así la CSP no cambia.
 * Sin precarga: el navegador baja solo las del estilo que usa el local.
 *
 * - Nocturno: Archivo con el eje de ancho (condensada para los títulos, normal para el texto).
 * - Mantel: Newsreader para los títulos, con cursiva; Instrument Sans para el texto.
 * - Mostrador: Young Serif para los títulos; Instrument Sans para el texto.
 * - Caramelo: DynaPuff para los títulos, como un envoltorio de golosina; Figtree para el texto.
 * - Plancha: Bowlby One, gorda como un cartel pintado; Barlow para el texto y Yellowtail solo para el neón.
 * - Banco: Gabarito para los títulos, redonda y firme; Barlow para el texto.
 * - Horno: Alfa Slab One, como los carteles de las pizzerías de siempre; Barlow para el texto.
 * - Barra: Caprasimo, gorda y blanda como la espuma; Instrument Sans para el texto.
 * - Vereda: Schibsted Grotesk para los títulos, firme y clara; Figtree para el texto.
 */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--fuente-archivo", preload: false, display: "swap" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--fuente-instrument", preload: false, display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--fuente-newsreader", preload: false, display: "swap" });
const youngSerif = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--fuente-young", preload: false, display: "swap" });
const dynapuff = DynaPuff({ subsets: ["latin"], variable: "--fuente-dynapuff", preload: false, display: "swap" });
const bowlby = Bowlby_One({ subsets: ["latin"], weight: "400", variable: "--fuente-bowlby", preload: false, display: "swap" });
const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fuente-barlow", preload: false, display: "swap" });
const yellowtail = Yellowtail({ subsets: ["latin"], weight: "400", variable: "--fuente-yellowtail", preload: false, display: "swap" });
const figtree = Figtree({ subsets: ["latin"], variable: "--fuente-figtree", preload: false, display: "swap" });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--fuente-gabarito", preload: false, display: "swap" });
const alfa = Alfa_Slab_One({ subsets: ["latin"], weight: "400", variable: "--fuente-alfa", preload: false, display: "swap" });
const caprasimo = Caprasimo({ subsets: ["latin"], weight: "400", variable: "--fuente-caprasimo", preload: false, display: "swap" });

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--fuente-schibsted", preload: false, display: "swap" });

export const variablesFuentes = [archivo.variable, instrument.variable, newsreader.variable, youngSerif.variable, dynapuff.variable, figtree.variable, bowlby.variable, barlow.variable, yellowtail.variable, gabarito.variable, alfa.variable, caprasimo.variable, schibsted.variable].join(" ");
