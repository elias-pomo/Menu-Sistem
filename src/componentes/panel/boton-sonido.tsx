"use client";

import { Bell, BellOff } from "lucide-react";
import Link from "next/link";
import { activarSonido, useActivarAlTocar, useConfigSonido, useSonidoActivo } from "./alerta-sonido";

/** Estado del sonido. Sin activar pide un toque; ya activo lleva a elegir cuál suena. */
export function BotonSonido() {
  const activo = useSonidoActivo();
  const { tipo } = useConfigSonido();
  useActivarAlTocar();

  if (!activo && tipo !== "ninguno") {
    return (
      <button type="button" onClick={() => activarSonido()} className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-100 px-4 text-sm font-medium text-amber-900">
        <BellOff className="size-4" aria-hidden />
        Activar sonido
      </button>
    );
  }
  const texto = tipo === "ninguno" ? "Sin sonido" : "Sonido activado";
  const Icono = tipo === "ninguno" ? BellOff : Bell;
  return (
    <Link
      href="/admin/ajustes/avisos"
      aria-label={`${texto}. Cambiarlo`}
      className={`inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium sm:px-4 ${tipo === "ninguno" ? "bg-realce text-tinta" : "bg-emerald-50 text-emerald-800"}`}
    >
      <Icono className="size-4" aria-hidden />
      <span className="max-sm:sr-only">{texto}</span>
    </Link>
  );
}
