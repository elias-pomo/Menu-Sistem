"use client";

import { useState } from "react";
import { formatearPesos, sumarCentavos } from "@/lib/dinero";
import type { SeguimientoReparacion } from "@/modulos/reparaciones";

/** El presupuesto que mandó el local, para aceptar o rechazar desde el seguimiento. */
export function PresupuestoCliente({ slug, token, reparacion: r, onCambio }: { slug: string; token: string; reparacion: SeguimientoReparacion; onCambio: (r: SeguimientoReparacion) => void }) {
  const [enviando, setEnviando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [error, setError] = useState("");
  const quote = r.quote;
  if (!quote) return null;

  async function responder(approve: boolean) {
    setEnviando(true);
    setError("");
    try {
      const respuesta = await fetch(`/api/v1/public/${slug}/repairs/${token}/quote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve, quotedAt: quote!.quotedAt }),
      });
      const cuerpo = await respuesta.json().catch(() => null);
      if (respuesta.ok) return onCambio(cuerpo.repair);
      setError(cuerpo?.error?.message ?? "Ocurrió un error. Probá de nuevo.");
      if (respuesta.status === 409) {
        const nueva = await fetch(`/api/v1/public/${slug}/repairs/${token}`, { cache: "no-store" });
        if (nueva.ok) onCambio((await nueva.json()).repair);
      }
    } catch {
      setError("No hay conexión. Revisá tu internet y probá de nuevo.");
    } finally {
      setEnviando(false);
      setRechazando(false);
    }
  }

  const total = sumarCentavos([...quote.items.map((i) => i.priceCents), r.pickupFeeCents]);
  // Sin trabajos aceptados antes, al rechazar se cobra solo la revisión; con trabajos, sigue lo que ya estaba.
  const siRechaza = r.items.length > 0 ? "Si no lo aceptás, seguimos con lo que ya estaba pedido." : r.diagnosisFeeCents > 0 ? `Si no lo aceptás, te devolvemos el equipo y pagás solo el diagnóstico: ${formatearPesos(r.diagnosisFeeCents)}.` : "Si no lo aceptás, te devolvemos el equipo sin cargo.";

  return (
    <section aria-labelledby="titulo-presupuesto" className="mt-6 rounded-tarjeta border-2 border-tinta bg-superficie p-5">
      <h2 id="titulo-presupuesto" className="titulo text-[1.35rem]">
        Presupuesto
      </h2>
      {quote.note && <p className="mt-2 whitespace-pre-line text-[16px]">{quote.note}</p>}
      <dl className="mt-3 text-[16px]">
        {quote.items.map((i, n) => (
          <div key={n} className="flex justify-between gap-4 border-b border-linea py-2.5">
            <dt>{i.name}</dt>
            <dd className="shrink-0 tabular-nums">{formatearPesos(i.priceCents)}</dd>
          </div>
        ))}
        {r.pickupFeeCents > 0 && (
          <div className="flex justify-between gap-4 border-b border-linea py-2.5">
            <dt>Retiro a domicilio</dt>
            <dd className="shrink-0 tabular-nums">{formatearPesos(r.pickupFeeCents)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4 pt-3 text-[18px] font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatearPesos(total)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[15px] text-tinta-suave">{siRechaza}</p>
      {error && (
        <p role="alert" className="mt-3 rounded-tarjeta border border-red-600/40 bg-red-50 px-4 py-2.5 text-[15px] text-red-900">
          {error}
        </p>
      )}
      {rechazando ? (
        <div className="mt-4 flex flex-col gap-2.5">
          <button type="button" disabled={enviando} onClick={() => responder(false)} className="presionable h-12 rounded-full border border-red-600/50 px-5 font-semibold text-red-700 disabled:opacity-50 oscuro:text-red-400">
            {enviando ? "Enviando…" : "Confirmar que no lo acepto"}
          </button>
          <button type="button" disabled={enviando} onClick={() => setRechazando(false)} className="presionable h-12 rounded-full font-medium">
            Volver
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5">
          <button type="button" disabled={enviando} onClick={() => responder(true)} className="presionable h-13 rounded-full bg-acento px-5 text-[17px] font-semibold text-sobre-acento disabled:opacity-50">
            {enviando ? "Enviando…" : "Aceptar el presupuesto"}
          </button>
          <button type="button" disabled={enviando} onClick={() => setRechazando(true)} className="presionable h-12 rounded-full border border-linea px-5 font-medium">
            No lo acepto
          </button>
        </div>
      )}
    </section>
  );
}
