"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { LocalDeLista } from "@/modulos/plataforma/locales";
import { haceCuanto, pesos, Talon, tonoDe, type Tono } from "./piezas";

type Filtro = "todos" | "ok" | "aviso" | "mal" | "pausa";

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: "todos", texto: "Todos" },
  { id: "ok", texto: "Al día" },
  { id: "aviso", texto: "Por vencer" },
  { id: "mal", texto: "Atrasados" },
  { id: "pausa", texto: "Suspendidos" },
];

/** `ahora` viene del servidor: así el "hace cuánto" es el mismo al hidratar. */
export function ListaLocales({ locales, ahora }: { locales: LocalDeLista[]; ahora: number }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");
  const conTono = useMemo(() => locales.map((l) => ({ ...l, tono: tonoDe(l.abono, Boolean(l.suspendedAt)) as Tono })), [locales]);
  const cuenta = (f: Filtro) => (f === "todos" ? conTono.length : conTono.filter((l) => l.tono === f).length);
  // Lo que se cobra por mes: abonos de los locales que no están suspendidos.
  const porMes = conTono.filter((l) => !l.suspendedAt).reduce((s, l) => s + l.monthlyFeeCents, 0);
  const texto = busqueda.trim().toLowerCase();
  const visibles = conTono.filter((l) => (filtro === "todos" || l.tono === filtro) && (!texto || l.name.toLowerCase().includes(texto) || l.slug.includes(texto)));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="pf-titulo text-3xl font-semibold md:text-4xl">Locales</h1>
          <p className="mt-1 text-pf-suave">
            {conTono.length} {conTono.length === 1 ? "local" : "locales"} · cobrás {pesos(porMes)} por mes
          </p>
        </div>
        <Link href="/plataforma/locales/nuevo" className="inline-flex h-11 items-center rounded-xl bg-pf-sello px-5 font-semibold text-white transition-transform active:scale-[0.97]">
          Nuevo local
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Filtrar por abono" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {FILTROS.map((f) => {
            const n = cuenta(f.id);
            const activo = filtro === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={activo}
                onClick={() => setFiltro(f.id)}
                data-tono={f.id === "todos" ? "neutro" : f.id}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${activo ? "border-pf-tinta bg-pf-tinta text-white" : "border-pf-linea bg-pf-superficie text-pf-tinta"}`}
              >
                {f.id !== "todos" && <span aria-hidden className="size-2 rounded-full bg-(--tono)" />}
                {f.texto}
                <span className={activo ? "text-white/70" : "text-pf-suave"}>{n}</span>
              </button>
            );
          })}
        </div>
        <label className="md:w-64">
          <span className="sr-only">Buscar local</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o link"
            className="h-10 w-full rounded-full border border-pf-linea bg-pf-superficie px-4 outline-none focus-visible:border-pf-sello"
          />
        </label>
      </div>

      <ul className="mt-5 flex flex-col gap-3">
        {visibles.map((l) => (
          <li key={l.id}>
            <Link href={`/plataforma/locales/${l.id}`} className="flex overflow-hidden rounded-2xl border border-pf-linea bg-pf-superficie transition-colors hover:border-pf-suave">
              <Talon estado={l.abono} suspendido={Boolean(l.suspendedAt)} />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-3 md:flex-row md:items-center md:gap-6">
                <div className="min-w-0 md:flex-1">
                  <p className="flex items-center gap-2">
                    <span aria-hidden className="size-3 shrink-0 rounded-full border border-black/10" style={{ background: l.primaryColor }} />
                    <span className="truncate text-lg font-semibold">{l.name}</span>
                  </p>
                  <p className="truncate text-sm text-pf-suave">/{l.slug}</p>
                </div>
                <p className="text-sm md:w-40">
                  {l.planName} · {l.monthlyFeeCents > 0 ? pesos(l.monthlyFeeCents) : "sin cargo"}
                </p>
                <p className="text-sm text-pf-suave md:w-44 md:text-right">
                  {l.orders30d} {l.orders30d === 1 ? "pedido" : "pedidos"} en 30 días
                  <span className="block">{l.lastOrderAt ? `Último ${haceCuanto(l.lastOrderAt, ahora)}` : "Todavía sin pedidos"}</span>
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {visibles.length === 0 && (
        <p className="mt-10 text-center text-pf-suave">{locales.length === 0 ? "Todavía no hay locales. Creá el primero con “Nuevo local”." : "Ningún local coincide con el filtro."}</p>
      )}
    </>
  );
}
