"use client";

import { Minus, Plus } from "lucide-react";
import Image from "next/image";
import { createElement, memo, type CSSProperties } from "react";
import { formatearPesos } from "@/lib/dinero";
import { maximoDe, type ProductoPublico } from "@/modulos/menu/tipos";
import { precioDeLista, textoPeso } from "@/modulos/pedidos/peso";
import { iconoProducto } from "./icono-producto";
import { llegoAlStock, Quedan } from "./quedan";

/** Fondo de la foto: rosa, lila y malva alternados, como las rayas del toldo. */
const TONOS = ["#fdeaf3", "#f1e8fe", "#fbeefb"];

type Props = {
  producto: ProductoPublico;
  categoria: string;
  /** Posición en la lista: alterna el color de fondo. */
  indice: number;
  aceptaPedidos: boolean;
  cantidad: number;
  onElegir: (producto: ProductoPublico) => void;
  onCambiar: (producto: ProductoPublico, cantidad: number) => void;
};

/**
 * Producto en el estilo Caramelo: la foto ocupa el ancho y termina en ondas, como el toldo; el botón
 * va sobre la foto. Con memo: al sumar uno se redibuja esa tarjeta y no el catálogo entero.
 */
export const TarjetaCaramelo = memo(function TarjetaCaramelo({ producto, categoria, indice, aceptaPedidos, cantidad, onElegir, onCambiar }: Props) {
  const porPeso = producto.saleUnit === "WEIGHT";
  const conHoja = porPeso || producto.groups.length > 0;
  const pedible = aceptaPedidos && !producto.isSoldOut;
  const boton = "presionable grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2";

  return (
    <li className={`tarjeta-producto flex flex-col ${cantidad > 0 && pedible ? "en-carrito" : ""}`} style={{ "--tono": TONOS[indice % TONOS.length] } as CSSProperties}>
      <div className="relative">
        <div className={`ondas relative aspect-[5/4] ${producto.isSoldOut ? "opacity-55 grayscale" : ""}`}>
          {producto.imageUrl ? (
            // multiply: el fondo blanco de las fotos de producto toma el color de la tarjeta.
            <Image src={producto.imageUrl} alt="" fill sizes="(min-width: 1024px) 210px, (min-width: 640px) 30vw, 45vw" className="object-cover mix-blend-multiply" />
          ) : (
            <span aria-hidden className="absolute inset-0 grid place-items-center pb-5 text-[#8f6fc0]">
              {createElement(iconoProducto(producto.name, categoria), { className: "size-12", strokeWidth: 1.25 })}
            </span>
          )}
        </div>
        {producto.tags.length > 0 && (
          <p className="absolute left-2 top-2 flex flex-wrap gap-1 pr-2.5">
            {producto.tags.map((t) => (
              <span key={t} className="rounded-full bg-tinta px-2.5 py-1 text-[12px] font-semibold leading-none text-lienzo first-letter:uppercase">
                {t}
              </span>
            ))}
          </p>
        )}
        {pedible && (
          <div className="absolute bottom-3.5 right-2">
            {cantidad > 0 && !conHoja ? (
              <div className="contador flex items-center rounded-full bg-superficie">
                <button type="button" onClick={() => onCambiar(producto, cantidad - 1)} aria-label={`Restar uno de ${producto.name}`} className={`${boton} text-tinta`}>
                  <Minus className="size-4" strokeWidth={2.25} aria-hidden />
                </button>
                <span className="min-w-7 text-center text-[17px] font-semibold tabular-nums" aria-live="polite">
                  <span key={cantidad} className="inline-block motion-safe:animate-[latido_260ms_var(--ease-salida)]">
                    {cantidad}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onCambiar(producto, cantidad + 1)}
                  disabled={cantidad >= maximoDe(producto)}
                  aria-label={`Sumar uno de ${producto.name}`}
                  className={`${boton} bg-acento text-sobre-acento disabled:opacity-40`}
                >
                  <Plus className="size-5" strokeWidth={2.25} aria-hidden />
                </button>
              </div>
            ) : (
              <div className={cantidad > 0 ? "contador flex items-center rounded-full bg-superficie" : ""}>
                {cantidad > 0 && (
                  <span className="pl-3.5 pr-2 text-[15px] font-semibold tabular-nums">
                    {porPeso ? textoPeso(cantidad) : cantidad}
                    <span className="sr-only"> en el carrito</span>
                  </span>
                )}
                <button type="button" onClick={() => onElegir(producto)} disabled={llegoAlStock(producto, cantidad)} aria-label={`Agregar ${producto.name}`} className={`${boton} bg-acento text-sobre-acento disabled:opacity-40 shadow-[0_6px_14px_-6px_rgb(96_52_140/0.6)]`}>
                  <Plus className="size-5" strokeWidth={2.25} aria-hidden />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-1">
        <p className={`titulo whitespace-nowrap text-[1.2rem] tabular-nums max-[360px]:text-[1.05rem] ${producto.isSoldOut ? "text-tinta-suave" : "text-tinta"}`}>
          {producto.isSoldOut ? "Agotado" : formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
          {porPeso && !producto.isSoldOut && <span className="font-cuerpo text-[13px] font-medium tracking-normal text-tinta-suave"> el kilo</span>}
        </p>
        <h3 className={`mt-0.5 text-pretty break-words text-[15px] leading-snug ${producto.isSoldOut ? "text-tinta-suave" : "text-tinta"}`}>{producto.name}</h3>
        <Quedan producto={producto} cantidad={cantidad} className="mt-0.5" />
        {producto.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-tinta-suave">{producto.description}</p>}
      </div>
    </li>
  );
});
