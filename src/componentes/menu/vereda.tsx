import Image from "next/image";
import type { CSSProperties } from "react";
import type { CategoriaPublica, NegocioPublico } from "@/modulos/menu/tipos";
import { DatosHero } from "./datos-hero";

/**
 * Encabezado del estilo Vereda: fondo azul petróleo y, al lado del nombre, la foto del primer producto que
 * tenga una. Sin fotos queda el nombre solo, sin hueco.
 */
export function HeroVereda({ negocio, categorias }: { negocio: NegocioPublico; categorias: CategoriaPublica[] }) {
  const foto = categorias.flatMap((c) => c.products).find((p) => p.imageUrl)?.imageUrl ?? categorias.find((c) => c.imageUrl)?.imageUrl;
  return (
    <header className="mb-3 overflow-hidden bg-(--petroleo) text-white [--m-tinta-suave:#d3e0e4] [--m-tinta:#ffffff]">
      <div className={`mx-auto max-w-2xl ${foto ? "md:grid md:max-w-5xl md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:items-center" : ""}`}>
        <div className="px-5 pt-9 md:py-12">
          {negocio.logoUrl && <Image src={negocio.logoUrl} alt="" width={64} height={64} preload className="mb-4 size-14 rounded-full object-cover" />}
          <h1 className="titulo text-balance break-words text-[clamp(2.1rem,9.4vw,3.4rem)]">{negocio.name}</h1>
          <p className="mt-3 text-[17px] leading-snug text-(--m-tinta-suave) md:text-[19px]">Comida casera, abundante y para compartir.</p>
          <DatosHero negocio={negocio} className={`mt-6 ${foto ? "" : "pb-8 md:pb-0"}`} />
        </div>
        {foto && (
          <div className="foto-hero relative mt-2 aspect-[4/3] md:mt-0">
            <Image src={foto} alt="" fill preload sizes="(min-width: 768px) 32rem, 100vw" className="object-cover" />
          </div>
        )}
      </div>
    </header>
  );
}

/** Un color por sección, en orden. Todos oscuros: el título va siempre en blanco (contraste mayor a 4,5). */
const TONOS = ["#a63a26", "#1f5a6e", "#8f5d10", "#53642d", "#7a2e45"];
export const tonoVereda = (indice: number) => ({ "--tono": TONOS[indice % TONOS.length] }) as CSSProperties;

/** Franja que abre cada sección: su color, el nombre y la foto de la categoría, si tiene. */
export function FranjaVereda({ categoria, idTitulo }: { categoria: CategoriaPublica; idTitulo: string }) {
  return (
    <div className={`relative flex items-center overflow-hidden rounded-t-tarjeta bg-(--tono) px-4 text-white ${categoria.imageUrl ? "h-28 sm:h-36" : "min-h-16 py-3"}`}>
      {categoria.imageUrl && (
        <div className="foto-franja absolute inset-y-0 right-0 w-[58%]">
          <Image src={categoria.imageUrl} alt="" fill sizes="(min-width: 640px) 24rem, 58vw" className="object-cover" />
        </div>
      )}
      <h2 id={idTitulo} className={`titulo relative text-[1.5rem] sm:text-[1.8rem] ${categoria.imageUrl ? "max-w-[52%]" : ""}`}>
        {categoria.name}
      </h2>
    </div>
  );
}
