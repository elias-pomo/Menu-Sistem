"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { formatearPesos } from "@/lib/dinero";
import { descuentoDe, normalizarCodigo, textoCupon, type CuponAplicable } from "@/modulos/cupones/calculo";

/** Código de descuento. Acá solo se prueba y se muestra: lo aplica el servidor al confirmar. */
export function CampoCupon({
  slug,
  subtotalCents,
  codigo,
  onCodigo,
  aplicado,
  onAplicado,
  error,
  onError,
  className,
}: {
  slug: string;
  subtotalCents: number;
  codigo: string;
  onCodigo: (codigo: string) => void;
  aplicado: CuponAplicable | null;
  onAplicado: (cupon: CuponAplicable | null) => void;
  error: string | undefined;
  onError: (mensaje: string | undefined) => void;
  className: string;
}) {
  const [probando, setProbando] = useState(false);

  async function probar() {
    const code = normalizarCodigo(codigo);
    if (!code || probando) return;
    setProbando(true);
    onError(undefined);
    try {
      const r = await fetch(`/api/v1/public/${slug}/coupon`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, subtotalCents }) });
      const datos = await r.json().catch(() => null);
      if (r.ok) onAplicado(datos.coupon);
      else onError(datos?.error?.message ?? "No pudimos revisar el cupón. Probá de nuevo.");
    } catch {
      onError("No hay conexión. Probá de nuevo.");
    }
    setProbando(false);
  }

  if (aplicado) {
    return (
      <div className="flex items-center gap-3 rounded-tarjeta border border-linea bg-superficie py-2 pl-4 pr-2" role="status">
        <Check className="size-5 shrink-0 text-emerald-700 oscuro:text-emerald-400" aria-hidden />
        <p className="min-w-0 flex-1 text-[15px]">
          <span className="font-semibold">{aplicado.code}</span>: {textoCupon(aplicado)}. Ahorrás {formatearPesos(descuentoDe(aplicado, subtotalCents))}.
        </p>
        <button
          type="button"
          onClick={() => {
            onAplicado(null);
            onCodigo("");
          }}
          aria-label="Quitar cupón"
          className="presionable grid size-11 shrink-0 place-items-center rounded-full text-tinta-suave hover:bg-realce"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor="cupon" className="text-[14px] font-medium text-tinta">
        ¿Tenés un cupón?
      </label>
      <span className="ml-2 text-[14px] text-tinta-suave">Opcional</span>
      <div className="flex items-end gap-2">
        <input
          id="cupon"
          value={codigo}
          onChange={(e) => {
            onCodigo(e.target.value);
            onError(undefined);
          }}
          onKeyDown={(e) => {
            // Enter prueba el cupón; no confirma el pedido.
            if (e.key !== "Enter") return;
            e.preventDefault();
            void probar();
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={30}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "error-cupon" : undefined}
          className={`${className} min-w-0 flex-1 uppercase`}
        />
        <button type="button" onClick={probar} disabled={!codigo.trim() || probando} className="presionable h-12 shrink-0 rounded-tarjeta border border-linea bg-superficie px-5 font-semibold disabled:opacity-50">
          {probando ? "…" : "Aplicar"}
        </button>
      </div>
      {error && (
        <p id="error-cupon" role="alert" className="mt-1.5 text-[14px] text-red-700 oscuro:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
