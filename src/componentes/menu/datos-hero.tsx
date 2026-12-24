import { Bike, MapPin, ShoppingBag, Store } from "lucide-react";
import { formatearPesos } from "@/lib/dinero";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { EstadoApertura } from "./estado-apertura";

/** Horario, envío, mínimo y dirección, en renglones: lo que se busca antes de pedir. */
export function DatosHero({ negocio, className }: { negocio: NegocioPublico; className: string }) {
  const Entrega = negocio.deliveryEnabled ? Bike : Store;
  return (
    <ul className={`flex flex-col gap-1.5 text-[15px] ${className}`}>
      <li>
        <EstadoApertura negocio={negocio} />
      </li>
      <li className="flex items-center gap-2">
        <Entrega className="size-4 shrink-0" aria-hidden />
        {negocio.deliveryEnabled ? (negocio.deliveryFeeCents ? `Envío ${formatearPesos(negocio.deliveryFeeCents)}` : "Envío gratis") : "Retiro en el local"}
      </li>
      {negocio.minOrderCents > 0 && (
        <li className="flex items-center gap-2">
          <ShoppingBag className="size-4 shrink-0" aria-hidden />
          Mínimo {formatearPesos(negocio.minOrderCents)}
        </li>
      )}
      {negocio.address && (
        <li className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{negocio.address}</span>
        </li>
      )}
    </ul>
  );
}
