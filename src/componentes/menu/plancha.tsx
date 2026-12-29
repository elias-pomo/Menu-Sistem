"use client";

import { Bike, MapPin, ShoppingBag, Store } from "lucide-react";
import Image from "next/image";
import { type CSSProperties, useEffect, useRef } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { textoEnvio } from "@/modulos/pedidos/envio";
import { EstadoApertura } from "./estado-apertura";
import { portadaDe } from "./logo-cartel";
import { HeroPortada } from "./portada";

const capa = (i: number) => ({ "--i": i }) as CSSProperties;

/** Cartel de neón propio de un local. */
const CARTEL: Record<string, string> = { "hawkens-food": "a la plancha" };

/** Chispas que suben de la plancha: posición (%), tamaño (px) y demora. */
const BRASAS: [number, number, number][] = [
  [-12, 4, 0],
  [2, 3, 5],
  [16, 5, 2],
  [38, 3, 7],
  [61, 4, 4],
  [84, 5, 1],
  [97, 3, 6],
  [111, 4, 3],
];

/**
 * Encabezado del estilo Plancha: la hamburguesa se arma sobre la plancha, con humo y brasas, y se abre apenas
 * al bajar. Todo es CSS sobre transform y opacidad (globals.css, sección Plancha): el menú se puede tocar
 * desde el primer momento.
 */
export function HeroPlancha({ negocio }: { negocio: NegocioPublico }) {
  const portada = portadaDe(negocio.slug);
  if (portada) return <HeroPortada negocio={negocio} portada={portada} />;
  return (
    <header className="hero-plancha relative overflow-hidden">
      <div className="mx-auto grid max-w-2xl gap-3 px-5 pb-7 pt-[max(1.25rem,env(safe-area-inset-top))] sm:grid-cols-[1fr_16rem] sm:items-end sm:gap-8 sm:pb-9 sm:pt-12">
        <div className="relative mx-auto w-[min(15.5rem,64vw)] sm:order-2 sm:w-full">
          <div aria-hidden className={CARTEL[negocio.slug] && "mt-9 sm:mt-11"}>
            {[0, 1, 2].map((i) => (
              <span key={i} className="humo" style={capa(i)} />
            ))}
            <Hamburguesa />
            {BRASAS.map(([x, tamano, demora], i) => (
              <span key={x} className="brasa" style={{ left: `${x}%`, width: tamano, height: tamano, "--i": demora, "--lado": i % 2 ? 1 : -1 } as CSSProperties} />
            ))}
            <div className="borde-plancha mt-1" />
          </div>
          {CARTEL[negocio.slug] ? (
            <p aria-hidden className="neon absolute left-1/2 top-0 z-10 -translate-x-1/2 -rotate-6 whitespace-nowrap text-[2.25rem] leading-none sm:text-[2.6rem]">{CARTEL[negocio.slug]}</p>
          ) : null}
        </div>

        <div className="relative z-10 sm:order-1">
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
          <Datos negocio={negocio} />
        </div>
      </div>
    </header>
  );
}

/** Bajada y datos del local: abierto, envío, mínimo y dirección. */
function Datos({ negocio }: { negocio: NegocioPublico }) {
  const dato = "inline-flex h-9 items-center gap-2 rounded-[0.5rem] border border-linea bg-superficie/80 px-3";
  return (
    <>
      <p className="mt-3 text-[17px] leading-snug text-tinta-suave">
        {negocio.deliveryEnabled ? "Hecho en el momento y te lo llevamos caliente." : "Hecho en el momento: pedí y pasá a buscarlo."}
      </p>
      <ul className="mt-5 flex flex-wrap gap-2 text-[14px] text-tinta">
        <li className={dato}>
          <EstadoApertura negocio={negocio} />
        </li>
        <li className={dato}>
          {negocio.deliveryEnabled ? <Bike className="size-4 text-tinta-suave" aria-hidden /> : <Store className="size-4 text-tinta-suave" aria-hidden />}
          {negocio.deliveryEnabled ? textoEnvio(negocio) : "Retiro en el local"}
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
    </>
  );
}

/** De abajo hacia arriba. `y`: apoyo de cada foto, y `w`: su ancho, sobre un cuadro de 600 × 690. */
const CAPAS = [
  { foto: "pan", w: 527, h: 262, y: 0 },
  { foto: "lechuga", w: 578, h: 308, y: 66 },
  { foto: "medallon", w: 530, h: 264, y: 154 },
  { foto: "cheddar", w: 521, h: 283, y: 158 },
  { foto: "medallon2", w: 546, h: 256, y: 269 },
  { foto: "cheddar2", w: 547, h: 281, y: 275 },
  { foto: "tomate", w: 569, h: 182, y: 376 },
  { foto: "tapa", w: 534, h: 282, y: 406 },
];

const VISTA = "plancha:vista";

/**
 * Hamburguesa de fotos recortadas (las de la landing, más livianas, en public/plancha). Cada capa tiene dos
 * cajas: la de afuera se separa con el scroll y la de adentro cae al entrar. A quien ya la vio se le arma
 * mucho más rápido.
 */
function Hamburguesa() {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(VISTA)) {
        caja.current?.getAnimations({ subtree: true }).forEach((a) => a instanceof CSSAnimation && a.animationName === "caer-capa" && a.updatePlaybackRate(5));
      }
      localStorage.setItem(VISTA, "1");
    } catch {
      // Sin almacenamiento (modo privado): se arma entera cada vez.
    }
  }, []);
  return (
    <div ref={caja} className="hamburguesa relative aspect-[600/690] w-full">
      <span className="sombra-plancha absolute inset-x-[2%] -bottom-[3%] h-[11%]" />
      {CAPAS.map((c, i) => (
        <span key={c.foto} className="capa-scroll absolute left-1/2 -translate-x-1/2" style={{ "--i": i, bottom: `${(c.y / 690) * 100}%`, width: `${(c.w / 600) * 100}%` } as CSSProperties}>
          <Image src={`/plancha/${c.foto}.webp`} alt="" width={c.w} height={c.h} unoptimized loading="eager" className="capa block h-auto w-full" />
        </span>
      ))}
    </div>
  );
}
