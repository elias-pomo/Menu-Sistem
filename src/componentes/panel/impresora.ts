"use client";

import { useSyncExternalStore } from "react";
import type { Papel } from "@/modulos/impresion/escpos";

/**
 * Impresora de este dispositivo. "directa": los datos van derecho a la térmica con Web Serial, sin
 * carteles (Chrome en Android y en la compu, con la impresora Bluetooth ya vinculada). "sistema": la
 * ventana de impresión de siempre. La configuración es del dispositivo, no del local.
 */

export type ConfigImpresora = { modo: "directa" | "sistema"; papel: Papel; alConfirmar: boolean };

const CLAVE = "panel:impresora";
const CLAVE_IMPRESOS = "panel:impresos";
const MAX_IMPRESOS = 500;
const EVENTO = "panel:impresora";

function leer<T>(clave: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento (modo privado): vale hasta recargar.
  }
}

let cache: { crudo: string | null; valor: ConfigImpresora | null } = { crudo: null, valor: null };
function leerConfig(): ConfigImpresora | null {
  let crudo: string | null = null;
  try {
    crudo = localStorage.getItem(CLAVE);
  } catch {}
  if (crudo !== cache.crudo) cache = { crudo, valor: leer<ConfigImpresora>(CLAVE) };
  return cache.valor;
}

export function guardarConfig(config: ConfigImpresora) {
  escribir(CLAVE, config);
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/** Configuración guardada, o null si nunca se configuró (y en el servidor). */
export const useConfigImpresora = () => useSyncExternalStore(suscribir, leerConfig, () => null);

export const leerImpresos = () => new Set(leer<string[]>(CLAVE_IMPRESOS) ?? []);
export function marcarImpresos(ids: readonly string[]) {
  escribir(CLAVE_IMPRESOS, [...new Set([...leerImpresos(), ...ids])].slice(-MAX_IMPRESOS));
}
export function desmarcarImpreso(id: string) {
  escribir(CLAVE_IMPRESOS, [...leerImpresos()].filter((x) => x !== id));
}

// ─── Web Serial (no viene en los tipos de TypeScript) ───

type Puerto = {
  readonly writable: WritableStream<Uint8Array<ArrayBuffer>> | null;
  open(opciones: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  forget?(): Promise<void>;
};
type Serial = { getPorts(): Promise<Puerto[]>; requestPort(): Promise<Puerto> };

const serial = () => (navigator as Navigator & { serial?: Serial }).serial;
export const admiteDirecta = () => typeof navigator !== "undefined" && !!serial();

export class ErrorImpresora extends Error {}

const ESPERA_MS = 20_000;
const conLimite = <T>(tarea: Promise<T>) =>
  Promise.race([tarea, new Promise<never>((_, no) => window.setTimeout(() => no(new ErrorImpresora("La impresora no responde.")), ESPERA_MS))]);

/** Abre la lista de impresoras vinculadas. Tiene que salir de un toque. False si la persona cerró la lista. */
export async function elegirImpresora(): Promise<boolean> {
  const s = serial();
  if (!s) throw new ErrorImpresora("Este navegador no puede conectarse directo a la impresora.");
  const anteriores = await s.getPorts();
  let elegida: Puerto;
  try {
    elegida = await s.requestPort();
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") return false;
    throw new ErrorImpresora("No se pudo abrir la lista de impresoras.");
  }
  // Queda una sola, así siempre se sabe a cuál va la comanda.
  for (const p of anteriores) if (p !== elegida) await p.close().catch(() => {}).then(() => p.forget?.());
  return true;
}

export const hayImpresoraElegida = async () => ((await serial()?.getPorts()) ?? []).length > 0;

async function enviar(datos: Uint8Array<ArrayBuffer>) {
  const [puerto] = (await serial()?.getPorts()) ?? [];
  if (!puerto) throw new ErrorImpresora("No hay ninguna impresora conectada a este dispositivo.");
  const yaAbierta = !!puerto.writable;
  const intentar = async () => {
    if (!puerto.writable) await puerto.open({ baudRate: 9600 });
    const w = puerto.writable!.getWriter();
    try {
      await w.write(datos);
    } finally {
      w.releaseLock();
    }
  };
  // La conexión queda abierta entre comandas: conectar tarda, y cerrarla enseguida puede cortar la impresión.
  try {
    await conLimite(intentar());
  } catch {
    await puerto.close().catch(() => {});
    if (yaAbierta) {
      // Se había apagado o alejado: se conecta de nuevo una vez.
      try {
        return await conLimite(intentar());
      } catch {
        await puerto.close().catch(() => {});
      }
    }
    throw new ErrorImpresora("No se pudo imprimir. Fijate que la impresora esté prendida, cerca y con papel.");
  }
}

let cola: Promise<unknown> = Promise.resolve();
/** De a una por vez, en orden. */
export function enviarAImpresora(datos: Uint8Array<ArrayBuffer>): Promise<void> {
  const turno = cola.then(() => enviar(datos));
  cola = turno.catch(() => {});
  return turno;
}
