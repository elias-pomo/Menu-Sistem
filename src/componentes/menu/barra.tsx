import Image from "next/image";
import type { CSSProperties } from "react";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { DatosHero } from "./datos-hero";

const orden = (i: number) => ({ "--i": i }) as CSSProperties;

/** Encabezado del estilo Barra: un cortado en vaso que se sirve delante del cliente. */
export function HeroBarra({ negocio }: { negocio: NegocioPublico }) {
  return (
    <header className="hero-barra mb-4 overflow-hidden text-[#2b170d] [--m-tinta-suave:#2b170d]">
      <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_9.5rem] items-end gap-1 px-5 pt-[max(1.75rem,env(safe-area-inset-top))] sm:grid-cols-[minmax(0,1fr)_17rem] sm:gap-8 sm:pt-10">
        <div className="pb-2">
          {negocio.logoUrl && <Image src={negocio.logoUrl} alt="" width={64} height={64} preload className="mb-4 size-14 rounded-full object-cover" />}
          <h1 className="titulo text-[clamp(2.7rem,13vw,4.75rem)]">{negocio.name}</h1>
          <p className="mt-3 text-[17px] leading-snug">Café recién hecho y algo rico para acompañar.</p>
        </div>
        <Cortado className="-mr-4 w-[calc(100%+1.5rem)] sm:mr-0 sm:w-full" />
      </div>
      <div className="mostrada">
        <DatosHero negocio={negocio} className="mx-auto max-w-2xl px-5 pb-6 pt-5 font-medium" />
      </div>
    </header>
  );
}

/** Espresso, leche y espuma suben en orden (--i) mientras caen los chorros. */
function Cortado({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 240 280" className={`block overflow-visible ${className}`} aria-hidden>
      <defs>
        <clipPath id="barra-vaso">
          <path d="M72 70H188L175 236Q174 246 164 246H96Q86 246 85 236Z" />
        </clipPath>
        <linearGradient id="barra-mezcla" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9a673" />
          <stop offset="1" stopColor="#7a4323" />
        </linearGradient>
      </defs>
      {[108, 132, 156].map((x, i) => (
        <path key={x} className="vapor" style={orden(i)} d={`M${x} 58c-10-12 10-20 0-32`} fill="none" stroke="#fffaf2" strokeWidth="5" strokeLinecap="round" opacity="0" />
      ))}
      <ellipse cx="130" cy="262" rx="104" ry="13" fill="#fffaf2" />
      <ellipse cx="130" cy="257" rx="104" ry="13" fill="#ffffff" />
      <ellipse cx="130" cy="256" rx="62" ry="6" fill="#e6d3bb" />
      <path d="M72 70H188L175 236Q174 246 164 246H96Q86 246 85 236Z" fill="#fffaf2" fillOpacity="0.42" />
      <rect className="chorro" style={orden(0)} x="125" y="-90" width="10" height="330" rx="5" fill="#3a1b0e" />
      <rect className="chorro" style={orden(1)} x="124" y="-90" width="12" height="250" rx="6" fill="#ffffff" />
      <g clipPath="url(#barra-vaso)">
        <rect className="nivel" style={orden(0)} x="66" y="164" width="128" height="84" fill="#3a1b0e" />
        <rect className="nivel" style={orden(1)} x="66" y="112" width="128" height="54" fill="url(#barra-mezcla)" />
        <g className="nivel" style={orden(2)}>
          <rect x="66" y="88" width="128" height="26" fill="#fff6e6" />
          <path d="M66 113q10 8 21 0t21 0 21 0 21 0 21 0 23 0v-6H66z" fill="#fff6e6" />
        </g>
      </g>
      {/* El vaso facetado del café de siempre. */}
      <path d="M96 76l7 164M118 76l3 166M142 76l-3 166M164 76l-7 164" stroke="#ffffff" strokeWidth="2.5" opacity="0.38" />
      <path d="M72 70H188L175 236Q174 246 164 246H96Q86 246 85 236Z" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M84 92l9 120" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
      <g className="medialuna">
        <path d="M6 256C-2 222 24 194 60 196c30 2 50 24 46 52-1 10-13 11-17 3-6-12-17-18-31-17-14 0-23 8-27 20-4 13-22 15-25 2z" fill="#c9762c" />
        <path d="M12 246c-2-24 18-43 46-42 21 1 37 13 40 31" fill="none" stroke="#eeb262" strokeWidth="8" strokeLinecap="round" />
        <path d="M22 212q9 10 12 26M45 198q3 16 5 35M72 198q-2 18-6 36M95 214q-9 11-17 27" fill="none" stroke="#8f4a17" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
