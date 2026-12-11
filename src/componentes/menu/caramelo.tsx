"use client";

import { Bike, ChevronRight, MapPin, ShoppingBasket, Store } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { CategoriaPublica, NegocioPublico } from "@/modulos/menu/tipos";
import { EstadoApertura } from "./estado-apertura";
import { useAparicion } from "./use-aparicion";

/** Categorías que van como tarjeta con foto: las primeras, en el orden que eligió el local. */
const DESTACADAS = 4;
/** Alcanzan para una pantalla de 1900 px; las que sobran quedan recortadas. */
const RAYAS = 64;

/** Encabezado del estilo Caramelo: el toldo del almacén, el nombre y lo que hace falta saber para pedir. */
export function HeroCaramelo({ negocio }: { negocio: NegocioPublico }) {
  const dato = "inline-flex h-9 items-center gap-2 rounded-full border border-linea bg-superficie/85 px-3.5";
  return (
    <header className="hero-caramelo relative overflow-hidden">
      <div aria-hidden className="toldo">
        {Array.from({ length: RAYAS }, (_, i) => (
          <span key={i} style={{ "--i": Math.min(i, 24) } as CSSProperties} />
        ))}
      </div>
      <div className="mx-auto max-w-4xl px-5 pb-5 pt-7">
        <div className="flex items-center gap-4">
          {negocio.logoUrl && <Image src={negocio.logoUrl} alt="" width={72} height={72} preload className="size-[4.5rem] shrink-0 rounded-[1.375rem] object-cover ring-1 ring-linea" />}
          <h1 className="titulo min-w-0 text-[clamp(2.5rem,12vw,4rem)] motion-safe:animate-[entrar-suave_480ms_var(--ease-salida)_80ms_both]">{negocio.name}</h1>
        </div>
        <p className="mt-2 text-balance text-[17px] leading-snug text-tinta-suave motion-safe:animate-[entrar-suave_480ms_var(--ease-salida)_140ms_both]">
          {negocio.deliveryEnabled ? "Elegí lo que necesitás y te lo llevamos." : "Elegí lo que necesitás y pasá a buscarlo."}
        </p>
        <ul className="mt-5 flex flex-wrap gap-2 text-[14px] text-tinta motion-safe:animate-[entrar-suave_480ms_var(--ease-salida)_200ms_both]">
          <li className={dato}>
            <EstadoApertura negocio={negocio} />
          </li>
          <li className={dato}>
            {negocio.deliveryEnabled ? <Bike className="size-4 text-tinta-suave" aria-hidden /> : <Store className="size-4 text-tinta-suave" aria-hidden />}
            {negocio.deliveryEnabled ? (negocio.deliveryFeeCents ? `Envío ${formatearPesos(negocio.deliveryFeeCents)}` : "Envío gratis") : "Retiro en el local"}
          </li>
          {negocio.minOrderCents > 0 && (
            <li className={dato}>
              <ShoppingBasket className="size-4 text-tinta-suave" aria-hidden />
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
    </header>
  );
}

/** Portada del catálogo: las primeras categorías con su foto y el resto en una grilla compacta. */
export function PortadaCaramelo({ categorias, onElegir }: { categorias: CategoriaPublica[]; onElegir: (id: string) => void }) {
  const resto = categorias.slice(DESTACADAS);
  const lista = useAparicion<HTMLUListElement>(true, categorias);
  return (
    <>
      <h2 className="titulo mb-3 text-[1.5rem]">Lo más buscado</h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {categorias.slice(0, DESTACADAS).map((c, i) => (
          <li key={c.id} style={{ animationDelay: `${120 + i * 60}ms` }} className="motion-safe:animate-[aparecer_460ms_var(--ease-salida)_both]">
            <TarjetaDestacada categoria={c} indice={i} onElegir={() => onElegir(c.id)} />
          </li>
        ))}
      </ul>
      {resto.length > 0 && (
        <>
          <h2 className="titulo mb-3 mt-9 text-[1.5rem]">Todo lo demás</h2>
          <ul ref={lista} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {resto.map((c, i) => (
              // Si en el celular queda una sola al final, ocupa todo el ancho.
              <li key={c.id} className="max-sm:last:odd:col-span-2">
                <button type="button" onClick={() => onElegir(c.id)} style={{ "--tono": i % 3 === 1 ? "#f3ebfe" : i % 3 === 2 ? "#fbeefb" : "#fdeaf3" } as CSSProperties} className="tarjeta-caramelo presionable flex h-full min-h-[6.5rem] w-full flex-col items-start justify-between gap-3 p-4 text-left">
                  <span className="titulo block text-[1.2rem]">{c.name}</span>
                  <span className="flex w-full items-center justify-between text-[14px] text-tinta-suave">
                    {c.products.length} {c.products.length === 1 ? "producto" : "productos"}
                    <ChevronRight className="size-4 shrink-0" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function TarjetaDestacada({ categoria, indice, onElegir }: { categoria: CategoriaPublica; indice: number; onElegir: () => void }) {
  return (
    <button
      type="button"
      onClick={onElegir}
      // Rosa y lila alternados: el velo tapa la foto del lado del texto, así siempre se lee.
      style={{ "--velo": indice % 2 === 0 ? "#fdeaf3" : "#f3ebfe" } as CSSProperties}
      className="tarjeta-caramelo tarjeta-foto presionable group block h-32 w-full text-left sm:h-40"
    >
      {categoria.imageUrl && (
        <span className="absolute inset-y-0 right-0 w-[74%] motion-safe:animate-[acercar_900ms_var(--ease-salida)_both]" style={{ animationDelay: `${120 + indice * 60}ms` }}>
          <Image
            src={categoria.imageUrl}
            alt=""
            fill
            preload={indice < 2}
            sizes="(min-width: 640px) 330px, 74vw"
            className="object-cover transition-transform duration-500 ease-salida group-active:scale-105 [@media(hover:hover)]:group-hover:scale-105"
          />
        </span>
      )}
      <span aria-hidden className="velo" />
      <span className="relative flex h-full flex-col justify-center px-5">
        <span className="titulo block text-[1.75rem]">{categoria.name}</span>
        <span className="mt-1 text-[15px] text-tinta">
          {categoria.products.length} {categoria.products.length === 1 ? "producto" : "productos"}
        </span>
      </span>
      <span aria-hidden className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-superficie text-tinta transition-transform duration-200 ease-salida [@media(hover:hover)]:group-hover:translate-x-0.5">
        <ChevronRight className="size-5" />
      </span>
    </button>
  );
}
