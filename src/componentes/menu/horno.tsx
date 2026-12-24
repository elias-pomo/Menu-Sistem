import Image from "next/image";
import type { CSSProperties } from "react";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { DatosHero } from "./datos-hero";

const orden = (i: number) => ({ "--i": i }) as CSSProperties;

/** Encabezado del estilo Horno: la pizza se arma vista de arriba y se separa la primera porción. */
export function HeroHorno({ negocio }: { negocio: NegocioPublico }) {
  return (
    <header className="hero-horno relative mb-5 overflow-hidden text-white [--m-tinta-suave:rgb(255_255_255/0.92)] [--m-tinta:#ffffff]">
      <div className="relative mx-auto max-w-2xl px-5 pb-12 pt-[13.25rem] sm:pb-14 sm:pt-16">
        <Pizza className="absolute -right-16 -top-[5.25rem] w-[18.5rem] sm:-right-24 sm:-top-6 sm:w-[25rem]" />
        <div className="relative sm:max-w-[21rem]">
          {negocio.logoUrl && <Image src={negocio.logoUrl} alt="" width={64} height={64} preload className="mb-4 size-14 rounded-full object-cover" />}
          <h1 className="titulo text-[clamp(2.3rem,10.5vw,3.6rem)]">{negocio.name}</h1>
          <p className="mt-3 text-[17px] leading-snug">{negocio.deliveryEnabled ? "Sale del horno y va para tu casa." : "Sale del horno: pedí y pasá a buscarla."}</p>
          <DatosHero negocio={negocio} className="mt-5" />
        </div>
      </div>
      <span aria-hidden className="cuadrille absolute inset-x-0 bottom-0 h-5" />
    </header>
  );
}

const C = 160;
const punto = (radio: number, grados: number) => {
  const a = (grados * Math.PI) / 180;
  return [+(C + radio * Math.cos(a)).toFixed(1), +(C + radio * Math.sin(a)).toFixed(1)] as const;
};
/** La porción que se separa va hacia abajo a la izquierda: de 112,5° a 157,5°. */
const [DESDE, HASTA] = [112.5, 157.5];
const cortar = (x: number, y: number) => `M${x} ${y}L${punto(190, DESDE)}L${punto(260, 135)}L${punto(190, HASTA)}Z`;
const hueco = cortar(C, C);
/** Apenas más grande que el hueco: mientras la pizza está entera no se ve el corte. */
const cuna = cortar(C + 3, C - 3);
const PORCIONES = Array.from({ length: 8 }, (_, i) => i * 45);
const HILOS = [
  ...[34, 62, 92, 112].map((r) => punto(r, DESDE)),
  ...[26, 50, 78, 106].map((r) => punto(r, HASTA)),
];
const DORADOS = [[104, 88, 11], [214, 96, 14], [236, 176, 10], [186, 238, 13], [120, 214, 10], [74, 168, 12], [150, 122, 9], [196, 158, 11], [128, 172, 8], [160, 66, 10]] as const;

/** Masa, salsa, muzzarella y aceitunas verdes, en el orden en que se hace. */
function Capas() {
  return (
    <>
      <g className="masa">
        <circle cx={C} cy={C} r="142" fill="#d99a4e" />
        <circle cx={C} cy={C} r="136" fill="#efc27e" />
        {PORCIONES.map((g) => (
          <ellipse key={g} cx={punto(134, g + 11)[0]} cy={punto(134, g + 11)[1]} rx="10" ry="4.5" transform={`rotate(${g + 101} ${punto(134, g + 11).join(" ")})`} fill="#b8702f" opacity="0.55" />
        ))}
      </g>
      <circle className="salsa" cx={C} cy={C} r="124" fill="#cf3a1f" />
      <g className="muzza">
        <path d="M160 44c22-2 40 9 58 18s38 24 46 46 14 46 6 68-20 42-38 58-44 30-70 32-50-6-70-20-38-34-46-58-6-50 6-72 28-42 50-56 36-14 58-16z" fill="#f8d77e" />
        <path d="M160 58c30-4 62 14 80 38s22 54 14 82" fill="none" stroke="#fdeab0" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
        {DORADOS.map(([x, y, r]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={r} ry={r * 0.7} transform={`rotate(${x} ${x} ${y})`} fill="#e39b3c" opacity="0.7" />
        ))}
      </g>
      {PORCIONES.map((g, i) => {
        const [x, y] = punto(i % 2 ? 72 : 80, g);
        return (
          <g key={g} className="aceituna" style={orden(i)}>
            <ellipse cx={x + 2} cy={y + 4} rx="13" ry="10.5" fill="#a8651c" opacity="0.45" />
            <ellipse cx={x} cy={y} rx="12.5" ry="10.5" transform={`rotate(${g} ${x} ${y})`} fill="#7d8f2e" />
            <ellipse cx={x - 3} cy={y - 3.5} rx="4.5" ry="2.6" fill="#c3cf6f" />
          </g>
        );
      })}
      <g className="oregano" stroke="#3f6b2a" strokeWidth="2.6" strokeLinecap="round">
        {PORCIONES.flatMap((g) => [[40, g + 20], [104, g + 14], [96, g - 17], [58, g - 9]] as const).map(([r, g]) => {
          const [x, y] = punto(r, g);
          return <path key={`${r}-${g}`} d={`M${x} ${y}l${g % 4 ? "4 2" : "-2 4"}`} />;
        })}
      </g>
    </>
  );
}

function Pizza({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 320 320" className={`overflow-visible ${className}`} aria-hidden>
      <defs>
        <clipPath id="horno-porcion">
          <path d={cuna} />
        </clipPath>
        <clipPath id="horno-resto">
          <path clipRule="evenodd" d={`M-20 -20H340V340H-20Z${hueco}`} />
        </clipPath>
      </defs>
      <ellipse className="masa" cx={C + 4} cy={C + 12} rx="142" ry="141" fill="#5c0f07" opacity="0.35" />
      <g clipPath="url(#horno-resto)">
        <Capas />
      </g>
      {HILOS.map(([x, y], i) => (
        <path key={i} className="hilo" style={orden(i)} d={`M${x} ${y}q-${i % 2 ? 8 : 15} 15-24 24`} fill="none" stroke="#fbe09a" strokeWidth={i % 3 ? 3 : 5} strokeLinecap="round" />
      ))}
      <g className="porcion">
        <g clipPath="url(#horno-porcion)">
          <Capas />
        </g>
      </g>
    </svg>
  );
}
