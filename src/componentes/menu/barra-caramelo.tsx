"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatearPesos } from "@/lib/dinero";
import type { MenuPublico } from "@/modulos/menu/tipos";
import type { evaluarCarrito } from "./carrito";
import { Miniatura } from "./miniatura";

const FOTOS = 3;

/** Barra del carrito en el estilo Caramelo: un toldito, lo último que se agregó y el total. */
export function BarraCaramelo({ menu, resumen }: { menu: MenuPublico; resumen: ReturnType<typeof evaluarCarrito> }) {
  const categoriaDe = new Map(menu.categories.flatMap((c) => c.products.map((p) => [p.id, c.name] as const)));
  const ultimos = resumen.lineas.filter((l) => l.estado === "ok").slice(-FOTOS).reverse();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        href={`/${menu.business.slug}/carrito`}
        className="barra-carrito presionable pointer-events-auto mx-auto block max-w-xl overflow-hidden rounded-tarjeta bg-superficie transition-[transform,opacity] duration-500 ease-hoja starting:translate-y-[120%] starting:opacity-0"
      >
        <span aria-hidden className="toldito" />
        <span className="flex items-center gap-3 pb-2.5 pl-3 pr-2.5 pt-1.5">
          <span className="flex">
            {ultimos.map((l, i) => (
              <Miniatura
                key={l.item.key}
                producto={l.producto}
                categoria={categoriaDe.get(l.item.productId) ?? ""}
                indice={i}
                className={`size-11 rounded-full ring-2 ring-superficie motion-safe:animate-[brotar_320ms_var(--ease-salida)_both] ${["z-[2]", "z-[1] -ml-4 max-[360px]:hidden", "-ml-4 max-[360px]:hidden"][i]}`}
              />
            ))}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="titulo block text-[1.15rem]">Ver carrito</span>
            <span className="mt-0.5 block text-[13px] text-tinta-suave">
              {resumen.unidades} {resumen.unidades === 1 ? "producto" : "productos"}
            </span>
          </span>
          <span className="flex h-12 items-center gap-1 rounded-full bg-acento pl-4 pr-2.5 text-sobre-acento">
            <span key={resumen.subtotalCents} className="titulo text-[1.1rem] tabular-nums motion-safe:animate-[latido_300ms_var(--ease-salida)]">
              {formatearPesos(resumen.subtotalCents)}
            </span>
            <ChevronRight className="size-5" aria-hidden />
          </span>
        </span>
      </Link>
    </div>
  );
}
