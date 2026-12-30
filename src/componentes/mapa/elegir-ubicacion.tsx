"use client";

import { LocateFixed, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Ubicacion } from "@/lib/ubicacion";

const Mapa = dynamic(() => import("./mapa"), { ssr: false, loading: () => <p className="grid h-full place-items-center text-[15px] text-tinta-suave">Cargando el mapa…</p> });

/** Diálogo con el mapa para marcar un punto. Montarlo solo mientras está abierto. */
export function ElegirUbicacion({
  titulo,
  ayuda,
  centro,
  local,
  valor,
  onGuardar,
  onCerrar,
}: {
  titulo: string;
  ayuda: string;
  centro: Ubicacion;
  local?: { nombre: string; punto: Ubicacion };
  valor: Ubicacion | null;
  onGuardar: (punto: Ubicacion | null) => void;
  onCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [punto, setPunto] = useState(valor);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const d = dialogo.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  function usarMiUbicacion() {
    setAviso("");
    if (!navigator.geolocation) return setAviso("Este navegador no puede ubicarte. Marcá el punto en el mapa.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuscando(false);
        setPunto({ lat: coords.latitude, lng: coords.longitude });
        setAviso("Fijate que el pin haya quedado justo. Si no, arrastralo.");
      },
      (error) => {
        setBuscando(false);
        setAviso(error.code === error.PERMISSION_DENIED ? "No diste permiso para ver tu ubicación. Marcá el punto en el mapa." : "No pudimos ubicarte. Marcá el punto en el mapa.");
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }

  return (
    <dialog
      ref={dialogo}
      // Escape: cierra el que lo abrió.
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
      aria-labelledby="mapa-titulo"
      className="m-0 h-dvh max-h-none w-full max-w-none bg-lienzo p-0 text-tinta backdrop:bg-black/45 sm:m-auto sm:h-[min(44rem,88dvh)] sm:max-w-2xl sm:rounded-tarjeta"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start gap-3 px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex-1">
            <h2 id="mapa-titulo" className="titulo text-[1.35rem]">
              {titulo}
            </h2>
            <p className="mt-0.5 text-[14px] text-tinta-suave">{ayuda}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar el mapa" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-realce">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="relative isolate flex-1 bg-realce">
          <Mapa centro={centro} local={local} punto={punto} onMarcar={setPunto} onFalla={() => setAviso("No se pudo cargar el mapa. Revisá tu internet.")} />
          <button
            type="button"
            onClick={usarMiUbicacion}
            disabled={buscando}
            className="absolute bottom-7 left-1/2 z-10 inline-flex h-12 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white px-5 text-[15px] font-semibold text-[#1c1917] shadow-[0_2px_10px_rgb(0_0_0/0.3)]"
          >
            <LocateFixed className="size-5" aria-hidden />
            {buscando ? "Buscando…" : "Usar mi ubicación"}
          </button>
        </div>
        <div className="px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <p role="status" className="text-center text-[14px] text-tinta-suave empty:hidden [&:not(:empty)]:mb-2.5">
            {aviso}
          </p>
          <div className="flex gap-2">
            {valor && (
              <button type="button" onClick={() => onGuardar(null)} className="h-12 rounded-full border border-linea px-5 font-medium">
                Quitar
              </button>
            )}
            <button type="button" disabled={!punto} onClick={() => onGuardar(punto)} className="h-12 flex-1 rounded-full bg-acento px-5 font-semibold text-sobre-acento disabled:opacity-50">
              {punto ? "Guardar ubicación" : "Tocá el mapa para poner el pin"}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
