import { Utensils } from "lucide-react";
import Image from "next/image";
import { createElement } from "react";
import { iconoProducto } from "@/componentes/menu/icono-producto";

/** Foto chica en la lista del menú, o el dibujo del producto si todavía no tiene. Decorativa: el nombre va al lado. */
export function FotoProducto({ url, nombre, categoria, apagada }: { url: string | null; nombre: string; categoria: string; apagada: boolean }) {
  return (
    <span aria-hidden className={`relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[min(var(--m-radio),0.875rem)] bg-realce text-tinta-suave ${apagada ? "opacity-50 grayscale" : ""}`}>
      {url ? <Image src={url} alt="" fill sizes="48px" className="object-cover" /> : createElement(iconoProducto(nombre, categoria, Utensils), { className: "size-6", strokeWidth: 1.5 })}
    </span>
  );
}
