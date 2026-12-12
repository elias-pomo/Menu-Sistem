import type { Metadata } from "next";
import { FormularioIngresoPlataforma } from "@/componentes/plataforma/ingreso";

export const metadata: Metadata = { title: "Ingresar" };

export default function PaginaIngresoPlataforma() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="pf-titulo text-4xl font-semibold">Plataforma</h1>
      <p className="mt-2 text-pf-suave">Locales, abonos y soporte.</p>
      <FormularioIngresoPlataforma />
    </main>
  );
}
