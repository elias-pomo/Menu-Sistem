"use client";

import { usePathname } from "next/navigation";

/** Pedidos usa todo el ancho de la compu para sus columnas; el resto se lee mejor angosto. */
export function AnchoPanel({ children }: { children: React.ReactNode }) {
  return <div className={`mx-auto px-4 py-5 md:py-8 ${usePathname() === "/admin" ? "max-w-[90rem]" : "max-w-3xl"}`}>{children}</div>;
}
