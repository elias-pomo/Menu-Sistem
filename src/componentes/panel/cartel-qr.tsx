"use client";

import { Printer } from "lucide-react";
import { useHidratado } from "@/componentes/use-hidratado";
import { HojaImpresion } from "./hoja-impresion";

type Qr = { lado: number; trazo: string };

function Cartel({ nombre, direccion, qr }: { nombre: string; direccion: string; qr: Qr }) {
  return (
    <div className="cartel-qr">
      <p className="cartel-nombre">{nombre}</p>
      <p className="cartel-llamado">Escaneá y pedí</p>
      <svg viewBox={`0 0 ${qr.lado} ${qr.lado}`} role="img" aria-label={`Código QR que abre ${direccion}`} shapeRendering="crispEdges">
        <rect width={qr.lado} height={qr.lado} fill="#fff" />
        <path d={qr.trazo} fill="#000" />
      </svg>
      <p className="cartel-direccion">{direccion}</p>
    </div>
  );
}

/** Cartel para el mostrador, la vidriera o la bolsa: abre el menú con la cámara del celular. */
export function CartelQr(props: { nombre: string; direccion: string; qr: Qr }) {
  const hidratado = useHidratado();
  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="titulo mr-auto text-[1.5rem]">Cartel con QR</h2>
        <button type="button" disabled={!hidratado} onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-full bg-acento px-5 font-semibold text-sobre-acento disabled:opacity-50">
          <Printer className="size-4" aria-hidden />
          Imprimir
        </button>
      </div>
      <p className="mt-1 text-tinta-suave">Pegalo en el mostrador o en la vidriera. Al escanearlo con la cámara se abre tu menú. También podés guardarlo como PDF desde la ventana de impresión.</p>
      <div className="mt-4 max-w-sm rounded-tarjeta border border-linea bg-white p-6">
        <Cartel {...props} />
      </div>
      <HojaImpresion>
        <Cartel {...props} />
      </HojaImpresion>
    </section>
  );
}
