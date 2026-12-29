"use client";

import { useEffect, useSyncExternalStore } from "react";
import { leerConfigSonido, NOTAS, SONIDO_INICIAL, type ConfigSonido, type TipoSonido } from "./sonidos";

/**
 * Aviso sonoro de pedido nuevo. Los navegadores solo dejan sonar después de un toque del usuario
 * (riesgo R11 del plan): el ingreso y cualquier toque en Pedidos o en el Taller ya lo activan.
 * El sonido elegido es de este dispositivo.
 */

const CLAVE = "panel:sonido";
const EVENTO = "panel:sonido";

let contexto: AudioContext | null = null;
let salida: AudioNode | null = null;

const avisarCambio = () => window.dispatchEvent(new Event(EVENTO));

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

let cache: { crudo: string | null; valor: ConfigSonido } = { crudo: null, valor: SONIDO_INICIAL };
function leerConfig(): ConfigSonido {
  let crudo = cache.crudo;
  try {
    crudo = localStorage.getItem(CLAVE);
  } catch {
    // Sin almacenamiento: vale lo último elegido hasta recargar.
  }
  if (crudo !== cache.crudo) cache = { crudo, valor: leerConfigSonido(crudo) };
  return cache.valor;
}

export function guardarConfigSonido(config: ConfigSonido) {
  const crudo = JSON.stringify(config);
  cache = { crudo, valor: config };
  try {
    localStorage.setItem(CLAVE, crudo);
  } catch {}
  avisarCambio();
}

export const useConfigSonido = () => useSyncExternalStore(suscribir, leerConfig, () => SONIDO_INICIAL);

/** Hay que llamarla desde un toque del usuario. */
export async function activarSonido(): Promise<boolean> {
  try {
    if (!contexto) {
      contexto = new AudioContext();
      // Fuerte pero sin saturar cuando se suman varias notas.
      const compresor = contexto.createDynamicsCompressor();
      compresor.connect(contexto.destination);
      salida = compresor;
      contexto.addEventListener("statechange", avisarCambio);
    }
    if (contexto.state !== "running") await contexto.resume();
  } catch {
    return false;
  }
  return sonidoActivo();
}

const sonidoActivo = () => contexto?.state === "running";
export const useSonidoActivo = () => useSyncExternalStore(suscribir, sonidoActivo, () => false);

/** Cualquier toque activa el sonido (y lo recupera si el celular lo cortó), salvo que se haya elegido no tenerlo. */
export function useActivarAlTocar() {
  useEffect(() => {
    const activar = () => {
      if (!sonidoActivo() && leerConfig().tipo !== "ninguno") void activarSonido();
    };
    window.addEventListener("click", activar);
    window.addEventListener("keydown", activar);
    return () => {
      window.removeEventListener("click", activar);
      window.removeEventListener("keydown", activar);
    };
  }, []);
}

export function tocar(tipo: TipoSonido) {
  if (!contexto || !salida || !sonidoActivo()) return;
  const inicio = contexto.currentTime + 0.02;
  for (const { t, f, dura, v, onda } of NOTAS[tipo]) {
    const oscilador = contexto.createOscillator();
    const volumen = contexto.createGain();
    oscilador.type = onda;
    oscilador.frequency.value = f;
    volumen.gain.setValueAtTime(0.0001, inicio + t);
    volumen.gain.exponentialRampToValueAtTime(v, inicio + t + 0.008);
    volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + t + dura);
    oscilador.connect(volumen).connect(salida);
    oscilador.start(inicio + t);
    oscilador.stop(inicio + t + dura + 0.02);
  }
}

/** El sonido elegido y vibración, si el dispositivo la tiene. */
export function sonarPedidoNuevo() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
  tocar(leerConfig().tipo);
}
