import { Bike, MapPin, ShoppingBag, Store } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { EstadoApertura } from "./estado-apertura";

const capa = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * Encabezado del estilo Plancha: la hamburguesa se arma sobre la plancha, sale el humo y prende el
 * cartel de neón. Es el único momento animado de la página (globals.css, sección Plancha).
 */
export function HeroPlancha({ negocio }: { negocio: NegocioPublico }) {
  const dato = "inline-flex h-9 items-center gap-2 rounded-[0.5rem] border border-linea bg-superficie/80 px-3";
  return (
    <header className="hero-plancha relative overflow-hidden">
      <div className="mx-auto grid max-w-2xl gap-3 px-5 pb-7 pt-[max(1.25rem,env(safe-area-inset-top))] sm:grid-cols-[1fr_16rem] sm:items-end sm:gap-8 sm:pb-9 sm:pt-12">
        <div aria-hidden className="relative mx-auto w-[min(14rem,64vw)] sm:order-2 sm:w-full">
          <p className="neon absolute left-1/2 top-0 z-10 -translate-x-1/2 -rotate-6 whitespace-nowrap text-[2.25rem] leading-none sm:text-[2.6rem]">a la plancha</p>
          <Hamburguesa className="mt-7 block w-full" />
          <div className="borde-plancha -mt-1.5" />
        </div>

        <div className="sm:order-1">
          <div className="flex items-center gap-4">
            {negocio.logoUrl && (
              <Image
                src={negocio.logoUrl}
                alt=""
                width={72}
                height={72}
                preload
                className="size-14 shrink-0 rounded-full sm:size-[4.25rem] object-cover shadow-[0_0_28px_-6px_var(--primary)] ring-2 ring-acento/60"
              />
            )}
            <h1 className="titulo min-w-0 text-[clamp(2.25rem,10.5vw,4rem)]">{negocio.name}</h1>
          </div>
          <p className="mt-3 text-[17px] leading-snug text-tinta-suave">
            {negocio.deliveryEnabled ? "Hecho en el momento y te lo llevamos caliente." : "Hecho en el momento: pedí y pasá a buscarlo."}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2 text-[14px] text-tinta">
            <li className={dato}>
              <EstadoApertura negocio={negocio} />
            </li>
            <li className={dato}>
              {negocio.deliveryEnabled ? <Bike className="size-4 text-tinta-suave" aria-hidden /> : <Store className="size-4 text-tinta-suave" aria-hidden />}
              {negocio.deliveryEnabled ? (negocio.deliveryFeeCents ? `Envío ${formatearPesos(negocio.deliveryFeeCents)}` : "Envío gratis") : "Retiro en el local"}
            </li>
            {negocio.minOrderCents > 0 && (
              <li className={dato}>
                <ShoppingBag className="size-4 text-tinta-suave" aria-hidden />
                Mínimo {formatearPesos(negocio.minOrderCents)}
              </li>
            )}
            {negocio.address && (
              <li className={`${dato} min-w-0 max-w-full`}>
                <MapPin className="size-4 shrink-0 text-tinta-suave" aria-hidden />
                <span className="truncate">{negocio.address}</span>
              </li>
            )}
          </ul>
        </div>
      </div>
    </header>
  );
}

/** La hamburguesa del cartel, de abajo hacia arriba: cada capa cae en orden (--i). */
function Hamburguesa({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 240 212" className={className}>
      <ellipse cx="120" cy="204" rx="94" ry="6" fill="#000" opacity="0.45" />
      <g className="capa" style={capa(0)}>
        <rect x="34" y="166" width="172" height="32" rx="15" fill="#b86a27" />
        <rect x="40" y="166" width="160" height="9" rx="4.5" fill="#d9893a" />
      </g>
      <g className="capa" style={capa(1)}>
        <rect x="26" y="140" width="188" height="31" rx="15.5" fill="#5b3020" />
        <path d="M52 151h28M98 158h42M158 150h32M70 163h22M150 164h20" stroke="#3b1d13" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="capa" style={capa(2)}>
        <path d="M24 131h192l-12 13-15-4-13 9-17-7-28 3-19-5-24 5-17-4-14 7-13-6z" fill="#f6b21b" />
        <rect className="queso-gota" style={capa(0)} x="66" y="140" width="11" height="22" rx="5.5" fill="#f6b21b" />
        <rect className="queso-gota" style={capa(1)} x="150" y="140" width="10" height="15" rx="5" fill="#f6b21b" />
        <rect className="queso-gota" style={capa(2)} x="190" y="139" width="8" height="11" rx="4" fill="#f6b21b" />
      </g>
      <g className="capa" style={capa(3)}>
        <path d="M34 123q16-10 32 0t32 0 32 0 32 0 32 0 26 0" fill="none" stroke="#a63b28" strokeWidth="11" strokeLinecap="round" />
        <path d="M34 123q16-10 32 0t32 0 32 0 32 0 32 0 26 0" fill="none" stroke="#e5876b" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      </g>
      <g className="capa" style={capa(4)}>
        <path d="M28 117C28 66 74 40 120 40s92 26 92 77z" fill="#de9038" />
        <path d="M56 86c12-22 38-33 64-33" fill="none" stroke="#f3b86c" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
        {[
          [88, 66, -20],
          [118, 57, 5],
          [148, 66, 25],
          [102, 86, -10],
          [136, 88, 15],
          [168, 92, 35],
          [72, 94, -35],
        ].map(([x, y, r]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="4.5" ry="2.4" transform={`rotate(${r} ${x} ${y})`} fill="#fbe8c4" />
        ))}
      </g>
      {[96, 122, 148].map((x, i) => (
        <path key={x} className="humo" style={capa(i)} d={`M${x} 32c-8-9 8-15 0-24`} fill="none" stroke="#f7ecd9" strokeWidth="3.5" strokeLinecap="round" opacity="0" />
      ))}
    </svg>
  );
}
