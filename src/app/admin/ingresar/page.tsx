import type { Metadata } from "next";
import { MarcoIngreso } from "@/componentes/panel/marco-panel";
import { FormularioIngreso } from "./formulario";

export const metadata: Metadata = { title: "Ingresar al panel", robots: { index: false } };

export default function PaginaIngreso() {
  return (
    <MarcoIngreso>
      <FormularioIngreso />
    </MarcoIngreso>
  );
}
