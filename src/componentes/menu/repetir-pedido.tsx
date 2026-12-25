"use client";

import { ChevronRight, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import type { MenuPublico } from "@/modulos/menu/tipos";
import { textoCantidad } from "@/modulos/pedidos/peso";
import { agregarItem, maximoParaItem, type Carrito, type ItemCarrito } from "./carrito";
import { leerItemsDelUltimoPedido } from "./datos-cliente";

type Props = { menu: MenuPublico; guardar: (cambio: (c: Carrito) => Carrito) => void; className?: string };

/** El último pedido hecho desde este celular, en un toque. Pasa por el carrito, que revisa precios y stock. */
export function RepetirPedido(props: Props) {
  return useHidratado() ? <Repetir {...props} /> : null;
}

function Repetir({ menu, guardar, className = "" }: Props) {
  const router = useRouter();
  const { slug, menuVersion } = menu.business;
  // Se lee una vez: si después agrega algo, la tarjeta no desaparece ni mueve la página.
  const [items] = useState<ItemCarrito[]>(() => leerItemsDelUltimoPedido(slug));
  const productos = new Map(menu.categories.flatMap((c) => c.products.map((p) => [p.id, p] as const)));
  const vigentes = items.flatMap((item) => {
    const producto = productos.get(item.productId);
    return producto && !producto.isSoldOut ? [{ item, producto }] : [];
  });
  if (vigentes.length === 0) return null;

  function repetir() {
    guardar((c) => vigentes.reduce((carrito, { item, producto }) => agregarItem(carrito, item, menuVersion, maximoParaItem(carrito, producto, item.key)), c));
    router.push(`/${slug}/carrito`);
  }

  return (
    <div className={className}>
      <button type="button" onClick={repetir} className="presionable flex w-full items-center gap-3.5 rounded-tarjeta border border-linea bg-superficie px-4 py-3 text-left text-tinta">
        <RotateCcw className="size-5 shrink-0 text-tinta-suave" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">Repetir tu último pedido</span>
          <span className="block truncate text-[14px] text-tinta-suave">{vigentes.map(({ item, producto }) => `${textoCantidad(item.quantity, producto.saleUnit)} ${producto.name}`).join(", ")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-tinta-suave" aria-hidden />
      </button>
    </div>
  );
}
