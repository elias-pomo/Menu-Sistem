"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { MarcoMenu } from "@/componentes/menu/marco";
import { ESTILOS_MENU, type EstiloMenu } from "@/modulos/menu/estilos";

type Aspecto = { estilo: EstiloMenu; color: string; nombre: string };

const CLAVE = "panel:aspecto";
const FONDO: Record<EstiloMenu, string> = { NOCTURNO: "#110f0d", MANTEL: "#f5efe4", MOSTRADOR: "#f8f1e8", CARAMELO: "#ffffff", PLANCHA: "#1b1511", BANCO: "#f3f6f8", HORNO: "#fbf8f4", BARRA: "#fdfbf8", VEREDA: "#f5f7f7" };

/** El color de la barra del celular acompaña al fondo del estilo. */
function useColorDeBarra(estilo: EstiloMenu) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", FONDO[estilo]);
  }, [estilo]);
}

/** El panel con la misma estética que el menú público del local. Guarda el aspecto para la pantalla de ingreso. */
export function MarcoPanel({ aspecto, className = "", children }: { aspecto: Aspecto; className?: string; children: ReactNode }) {
  const guardado = JSON.stringify(aspecto);
  useColorDeBarra(aspecto.estilo);
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, guardado);
    } catch {
      // Sin almacenamiento (modo privado): el ingreso queda con el aspecto general.
    }
  }, [guardado]);
  return (
    <MarcoMenu estilo={aspecto.estilo} color={aspecto.color} className={`panel ${className}`}>
      {children}
    </MarcoMenu>
  );
}

const suscribir = () => () => {};
const leer = () => {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
};

/** Antes de ingresar no se sabe de qué local es: se usa el último que entró en este dispositivo. */
function interpretar(texto: string | null): Aspecto | null {
  if (!texto) return null;
  try {
    const a = JSON.parse(texto) as Partial<Aspecto>;
    const valido = ESTILOS_MENU.includes(a.estilo as EstiloMenu) && /^#[0-9a-f]{6}$/i.test(a.color ?? "") && typeof a.nombre === "string";
    return valido ? (a as Aspecto) : null;
  } catch {
    return null;
  }
}

export function MarcoIngreso({ children }: { children: ReactNode }) {
  const aspecto = interpretar(useSyncExternalStore(suscribir, leer, () => null));
  const estilo = aspecto?.estilo ?? "MOSTRADOR";
  useColorDeBarra(estilo);
  return (
    <MarcoMenu estilo={estilo} color={aspecto?.color ?? "#c2410c"} className="panel flex flex-col">
      <span aria-hidden className="toldito hidden caramelo:block" />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-10">
        {aspecto && <p className="titulo text-[2.4rem]">{aspecto.nombre}</p>}
        <h1 className={aspecto ? "mt-2 text-lg font-semibold" : "titulo text-[2.2rem]"}>Ingresar al panel</h1>
        <p className="mt-1 text-tinta-suave">Pedidos y menú de tu local.</p>
        {children}
      </main>
    </MarcoMenu>
  );
}
