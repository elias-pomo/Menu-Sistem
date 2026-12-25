"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatearPesos, pesosACentavos, sumarCentavos } from "@/lib/dinero";
import type { ReparacionPanel } from "@/modulos/reparaciones";
import { MAXIMO_TRABAJOS } from "@/modulos/reparaciones/equipos";
import { NOMBRE_DIAGNOSTICO, type ItemPresupuesto } from "@/modulos/reparaciones/estados";

const CAMPO = "h-11 min-w-0 rounded-tarjeta border border-linea bg-superficie px-3";
const escribir = (cents: number) => String(cents / 100).replace(".", ",");
const vacio = () => ({ clave: crypto.randomUUID(), name: "", precio: "" });

/** Presupuesto enviado: qué dice y en qué quedó. Con la respuesta pendiente, el personal la puede marcar. */
export function PresupuestoEnviado({ quote, bloqueado, onResponder }: { quote: NonNullable<ReparacionPanel["quote"]>; bloqueado: boolean; onResponder: (aprobar: boolean) => void }) {
  if (quote.status !== "PENDING") {
    return (
      <p className={`mt-3 rounded-tarjeta px-3 py-2 text-[15px] font-medium ${quote.status === "APPROVED" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>
        {quote.status === "APPROVED" ? "El cliente aceptó el presupuesto." : "El cliente no aceptó el presupuesto."}
      </p>
    );
  }
  return (
    <div className="mt-3 rounded-tarjeta border border-amber-300 bg-amber-50 px-3 py-3 text-[15px] text-amber-950">
      <p className="font-semibold">Presupuesto de {formatearPesos(sumarCentavos(quote.items.map((i) => i.priceCents)))}, esperando respuesta</p>
      <p className="mt-1">{quote.items.map((i) => i.name).join(", ")}</p>
      {quote.note && <p className="mt-1 text-sm">{quote.note}</p>}
      <p className="mt-2 text-sm">Avisale por WhatsApp: lleva el link para responder. Si te contesta de otra forma, marcalo acá.</p>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={bloqueado} onClick={() => onResponder(true)} className="h-11 flex-1 rounded-full border border-amber-400 font-medium disabled:opacity-40">
          Lo aceptó
        </button>
        <button type="button" disabled={bloqueado} onClick={() => onResponder(false)} className="h-11 flex-1 rounded-full border border-amber-400 font-medium disabled:opacity-40">
          No lo aceptó
        </button>
      </div>
    </div>
  );
}

/** Armar el presupuesto: los trabajos completos con su precio. Al aceptarlo, reemplazan a los de la reparación. */
export function FormularioPresupuesto({
  reparacion: r,
  sugeridos,
  enviando,
  onEnviar,
  onVolver,
}: {
  reparacion: ReparacionPanel;
  sugeridos: ItemPresupuesto[];
  enviando: boolean;
  onEnviar: (datos: { items: ItemPresupuesto[]; note: string | null }) => void;
  onVolver: () => void;
}) {
  const [filas, setFilas] = useState(() => {
    const base = r.quote && r.quote.status !== "APPROVED" ? r.quote.items : r.items.filter((i) => i.name !== NOMBRE_DIAGNOSTICO);
    return base.length ? base.map((i) => ({ clave: crypto.randomUUID(), name: i.name, precio: escribir(i.priceCents) })) : [vacio()];
  });
  const [note, setNote] = useState(r.quote?.status === "PENDING" ? (r.quote.note ?? "") : "");
  const [error, setError] = useState("");
  const lista = `trabajos-${r.id}`;
  const precios = filas.map((f) => pesosACentavos(f.precio));

  function editar(i: number, cambio: { name?: string; precio?: string }) {
    setError("");
    setFilas((l) =>
      l.map((f, n) => {
        if (n !== i) return f;
        // Al elegir un trabajo de la lista del local, completa el precio.
        const conocido = cambio.name && !f.precio ? sugeridos.find((s) => s.name === cambio.name) : undefined;
        return { ...f, ...cambio, ...(conocido && { precio: escribir(conocido.priceCents) }) };
      }),
    );
  }

  return (
    <form
      method="post"
      noValidate
      className="mt-3 flex flex-col gap-2 rounded-tarjeta border border-linea p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (filas.some((f) => !f.name.trim()) || precios.includes(null)) return setError("Completá el trabajo y el precio de cada renglón.");
        onEnviar({ items: filas.map((f, i) => ({ name: f.name.trim(), priceCents: precios[i]! })), note: note.trim() || null });
      }}
    >
      <p className="font-semibold">Presupuesto</p>
      <p className="text-sm text-tinta-suave">Poné todos los trabajos, también los que ya había elegido. Si lo acepta, esta lista pasa a ser la reparación.</p>
      <datalist id={lista}>
        {sugeridos.map((s) => (
          <option key={s.name} value={s.name} />
        ))}
      </datalist>
      {filas.map((f, i) => (
        <div key={f.clave} className="flex items-center gap-2">
          <input list={lista} value={f.name} onChange={(e) => editar(i, { name: e.target.value })} maxLength={80} placeholder="Trabajo" aria-label={`Trabajo ${i + 1}`} autoComplete="off" className={`${CAMPO} flex-1`} />
          <input value={f.precio} onChange={(e) => editar(i, { precio: e.target.value })} inputMode="decimal" placeholder="$" aria-label={`Precio del trabajo ${i + 1}`} className={`${CAMPO} w-28`} />
          {filas.length > 1 && (
            <button type="button" aria-label={`Quitar el trabajo ${i + 1}`} onClick={() => setFilas((l) => l.filter((_, n) => n !== i))} className="grid size-11 shrink-0 place-items-center rounded-full text-tinta-suave hover:bg-realce">
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
      ))}
      {filas.length < MAXIMO_TRABAJOS && (
        <button type="button" onClick={() => setFilas((l) => [...l, vacio()])} className="inline-flex h-11 items-center gap-2 self-start rounded-full border border-linea px-4 text-sm font-medium">
          <Plus className="size-4" aria-hidden />
          Otro trabajo
        </button>
      )}
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Qué encontraste (opcional, lo ve el cliente)" aria-label="Nota para el cliente" className="rounded-tarjeta border border-linea bg-superficie px-3 py-2" />
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className="h-11 flex-1 rounded-full bg-acento px-3 font-semibold text-sobre-acento disabled:opacity-40">
          Guardar presupuesto{!precios.includes(null) && ` de ${formatearPesos(sumarCentavos(precios as number[]))}`}
        </button>
        <button type="button" onClick={onVolver} className="h-11 rounded-full border border-linea px-4">
          Volver
        </button>
      </div>
    </form>
  );
}
