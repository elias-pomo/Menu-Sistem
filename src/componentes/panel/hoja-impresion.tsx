"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHidratado } from "@/componentes/use-hidratado";

/** Lo único que sale al imprimir mientras está montado (reglas en globals.css, "Impresión"). En pantalla no se ve. */
export function HojaImpresion({ children }: { children: ReactNode }) {
  return useHidratado() ? createPortal(<div className="hoja-impresion">{children}</div>, document.body) : null;
}
