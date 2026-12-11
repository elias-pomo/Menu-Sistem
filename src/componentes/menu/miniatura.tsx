import Image from "next/image";
import { createElement } from "react";
import type { ProductoPublico } from "@/modulos/menu/tipos";
import { iconoProducto } from "./icono-producto";

const TONOS = ["#fdeaf3", "#f1e8fe", "#fbeefb"];

/** Foto chica del producto, o su dibujo si todavía no tiene (estilo Caramelo). Decorativa: el nombre va al lado. */
export function Miniatura({ producto, categoria, indice, className }: { producto: ProductoPublico | null; categoria: string; indice: number; className: string }) {
  return (
    <span aria-hidden className={`relative isolate grid shrink-0 place-items-center overflow-hidden text-[#8f6fc0] ${className}`} style={{ background: TONOS[indice % TONOS.length] }}>
      {producto?.imageUrl ? (
        <Image src={producto.imageUrl} alt="" fill sizes="72px" className="object-cover mix-blend-multiply" />
      ) : (
        createElement(iconoProducto(producto?.name ?? "", categoria), { className: "size-1/2", strokeWidth: 1.5 })
      )}
    </span>
  );
}
