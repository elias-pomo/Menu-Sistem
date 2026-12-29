"use client";

import { Volume2 } from "lucide-react";
import { useHidratado } from "@/componentes/use-hidratado";
import { activarSonido, guardarConfigSonido, tocar, useConfigSonido } from "./alerta-sonido";
import { BotonAvisos } from "./boton-avisos";
import { SONIDOS, type TipoSonido } from "./sonidos";

const TARJETA = "rounded-tarjeta border border-linea bg-superficie p-4 sm:p-5";

/** Cómo avisa este dispositivo de un pedido nuevo: el sonido del panel abierto y las notificaciones. */
export function AjustesAvisos({ clavePush }: { clavePush: string | null }) {
  const hidratado = useHidratado();
  const config = useConfigSonido();

  async function escuchar(tipo: TipoSonido) {
    if (await activarSonido()) tocar(tipo);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-tinta-suave">Esta configuración vale solo para este celular o esta compu.</p>

      <fieldset className={TARJETA} disabled={!hidratado}>
        <legend className="sr-only">Sonido de pedido nuevo</legend>
        <h2 className="titulo text-[1.25rem]">Sonido de pedido nuevo</h2>
        <p className="mt-1 text-sm text-tinta-suave">Suena con el panel abierto en Pedidos. Fijate que el volumen multimedia esté alto.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {SONIDOS.map(({ tipo, nombre, detalle }) => (
            <li key={tipo} className={`flex items-center gap-2 rounded-tarjeta border pr-2 ${config.tipo === tipo ? "border-acento bg-realce" : "border-linea"}`}>
              <label className="flex min-h-12 flex-1 cursor-pointer items-start gap-3 p-3">
                <input
                  type="radio"
                  name="sonido"
                  checked={config.tipo === tipo}
                  onChange={() => {
                    guardarConfigSonido({ ...config, tipo });
                    void escuchar(tipo);
                  }}
                  className="mt-0.5 size-5 shrink-0 accent-emerald-700"
                />
                <span>
                  <span className="font-medium">{nombre}</span>
                  <span className="block text-sm text-tinta-suave">{detalle}</span>
                </span>
              </label>
              {tipo !== "ninguno" && (
                <button type="button" onClick={() => escuchar(tipo)} aria-label={`Escuchar ${nombre}`} className="grid size-11 shrink-0 place-items-center rounded-full border border-linea bg-superficie">
                  <Volume2 className="size-5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
        {config.tipo !== "ninguno" && (
          <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 border-t border-linea pt-4">
            <input type="checkbox" checked={config.repetir} onChange={() => guardarConfigSonido({ ...config, repetir: !config.repetir })} className="mt-0.5 size-6 shrink-0 accent-emerald-700" />
            <span>
              <span className="font-medium">Repetir hasta que lo confirmes</span>
              <span className="block text-sm text-tinta-suave">Vuelve a sonar cada 10 segundos mientras haya un pedido sin confirmar. Se calla al abrirlo.</span>
            </span>
          </label>
        )}
      </fieldset>

      {clavePush && (
        <section className={TARJETA}>
          <h2 className="titulo text-[1.25rem]">Avisos con el panel cerrado</h2>
          <p className="mt-1 text-sm text-tinta-suave">Llegan como una notificación, aunque el celular esté bloqueado.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <BotonAvisos clavePublica={clavePush} />
          </div>
          <p className="mt-4 border-t border-linea pt-4 text-sm text-tinta-suave">
            Estos avisos usan el sonido del celular, no el de arriba. En Android se puede poner uno distinto:{" "}
            <a href="/ayuda#avisos" target="_blank" rel="noreferrer" className="font-medium text-tinta underline underline-offset-4">
              cómo cambiarlo
            </a>
            .
          </p>
        </section>
      )}
    </div>
  );
}
