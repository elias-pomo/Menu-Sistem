import type { Metadata } from "next";
import { ListaLocales } from "@/componentes/plataforma/lista-locales";
import { listarLocales, sesionDePaginaPlataforma } from "@/modulos/plataforma";

export const metadata: Metadata = { title: "Locales" };

export default async function PaginaLocales() {
  await sesionDePaginaPlataforma();
  const { locales, ahora } = await listarLocales();
  return <ListaLocales locales={locales} ahora={ahora} />;
}
