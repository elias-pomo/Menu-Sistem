import { Bike, MapPin, Store } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { EstadoApertura } from "./estado-apertura";

/** Encabezado del estilo Banco: el paño de trabajo con un celular abierto por capas. */
export function HeroBanco({ negocio, repara }: { negocio: NegocioPublico; repara: boolean }) {
  return (
    <header className={`hero-banco overflow-hidden ${repara ? "pb-20" : "mb-4 pb-8"}`}>
      <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_8.75rem] items-center gap-2 px-5 pt-[max(1.75rem,env(safe-area-inset-top))] sm:grid-cols-[minmax(0,1fr)_16rem] sm:gap-6 sm:pt-10">
        <div>
          {negocio.logoUrl && <Image src={negocio.logoUrl} alt="" width={64} height={64} preload className="mb-4 size-14 rounded-tarjeta object-cover" />}
          <h1 className="titulo text-[clamp(2.4rem,11vw,4.25rem)]">{negocio.name}</h1>
          <p className="mt-3 text-[17px] leading-snug text-white/90">{repara ? "Accesorios y reparación de celulares y tablets." : "Accesorios para tu celular."}</p>
        </div>
        <Desarmado className="-mr-3 w-[calc(100%+0.75rem)] sm:mr-0 sm:w-full" />
      </div>
      <ul className="mx-auto mt-5 flex max-w-2xl flex-col gap-1.5 px-5 text-[15px] text-white [--m-tinta-suave:rgb(255_255_255/0.88)] [--m-tinta:#ffffff]">
        <li>
          <EstadoApertura negocio={negocio} />
        </li>
        <li className="flex items-center gap-2">
          {negocio.deliveryEnabled ? <Bike className="size-4 shrink-0" aria-hidden /> : <Store className="size-4 shrink-0" aria-hidden />}
          {negocio.deliveryEnabled ? (negocio.deliveryFeeCents ? `Envío ${formatearPesos(negocio.deliveryFeeCents)}` : "Envío gratis") : "Retiro en el local"}
        </li>
        {negocio.address && (
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{negocio.address}</span>
          </li>
        )}
      </ul>
    </header>
  );
}

const SEPARACION = 50;

/** Una capa acostada en perspectiva. Al entrar, parte de la posición armada (--junta) y se separa. */
function Pieza({ nivel, children }: { nivel: number; children: ReactNode }) {
  return (
    <g className="pieza" style={{ "--junta": `${(1.5 - nivel) * (SEPARACION - 7)}px` } as CSSProperties}>
      <g transform={`matrix(0.866 0.5 -0.866 0.5 172 ${8 + nivel * SEPARACION})`}>{children}</g>
    </g>
  );
}

/** De abajo hacia arriba: tapa, batería y placa, pantalla y el vidrio roto. */
function Desarmado({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 264 312" className={className} aria-hidden>
      <Pieza nivel={3}>
        <rect x="6" y="6" width="100" height="190" rx="17" fill="#0a2c41" opacity="0.45" />
        <rect width="100" height="190" rx="17" fill="#0f3a55" />
        <rect x="4" y="4" width="92" height="182" rx="14" fill="#174d6e" />
        <rect x="12" y="12" width="30" height="42" rx="9" fill="#0b2f46" />
        <circle cx="27" cy="24" r="7" fill="#5b8fae" />
        <circle cx="27" cy="42" r="7" fill="#5b8fae" />
      </Pieza>
      <Pieza nivel={2}>
        <rect width="100" height="190" rx="17" fill="#c9d6de" />
        <rect x="8" y="8" width="84" height="62" rx="7" fill="#1d7a5a" />
        <path d="M16 20h20M16 27h14M66 58h18M58 51h12" stroke="#9fe0c3" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="42" y="20" width="24" height="24" rx="3" fill="#12222e" />
        <rect x="72" y="16" width="13" height="16" rx="2" fill="#12222e" />
        <rect x="14" y="38" width="16" height="22" rx="2" fill="#e8eef2" />
        {/* Cinta de poliimida: el ámbar que tiene toda placa. */}
        <rect x="44" y="66" width="20" height="16" fill="var(--primary)" />
        <rect x="14" y="78" width="72" height="84" rx="7" fill="#26343f" />
        <rect x="22" y="88" width="36" height="6" rx="3" fill="#8ea3b1" />
        <rect x="22" y="100" width="22" height="6" rx="3" fill="#5f7585" />
        <rect x="34" y="170" width="32" height="10" rx="3" fill="#7f929e" />
      </Pieza>
      <Pieza nivel={1}>
        <rect width="100" height="190" rx="17" fill="#12222e" />
        <rect x="4" y="4" width="92" height="182" rx="13" fill="#2b86b8" />
        <circle cx="50" cy="118" r="46" fill="#58abd6" />
        <circle cx="50" cy="118" r="26" fill="#a6d8f0" />
        <rect x="36" y="10" width="28" height="7" rx="3.5" fill="#12222e" />
      </Pieza>
      <Pieza nivel={0}>
        <rect width="100" height="190" rx="17" fill="#ffffff" fillOpacity="0.3" stroke="#ffffff" strokeWidth="2.5" />
        <path d="M66 60 100 38M66 60 82 0M66 60 26 0M66 60 0 74M66 60 30 128 34 190M66 60 84 122 100 134M46 26 73 32 92 43M34 67 48 94 76 95 87 47M30 128 84 122" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
      </Pieza>
    </svg>
  );
}
