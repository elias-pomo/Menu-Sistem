"use client";

import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos, pesosACentavos } from "@/lib/dinero";
import type { CuponPanel } from "@/modulos/cupones";
import { normalizarCodigo, textoCupon, type TipoCupon } from "@/modulos/cupones/calculo";
import { ErrorApi, llamarApi } from "./api";

const CAMPO = "mt-1 h-12 w-full rounded-tarjeta border border-linea bg-superficie px-3";
const RUTA = "/api/v1/admin/coupons";
const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

/** Cupones de descuento: crear, apagar y borrar. `hoy` es la fecha en el huso del local. */
export function CuponesPanel({ cupones, hoy }: { cupones: CuponPanel[]; hoy: string }) {
  const router = useRouter();
  const hidratado = useHidratado();
  const [creando, setCreando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function accion(llamada: () => Promise<unknown>) {
    setErrores({});
    setGeneral("");
    setEnviando(true);
    try {
      await llamada();
      setCreando(false);
      router.refresh();
    } catch (e) {
      if (e instanceof ErrorApi) setErrores(e.fields);
      setGeneral(e instanceof ErrorApi ? e.message : "Ocurrió un error.");
    }
    setEnviando(false);
  }

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="titulo mr-auto text-[1.5rem]">Cupones de descuento</h2>
        {!creando && (
          <button type="button" disabled={!hidratado} onClick={() => setCreando(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-acento px-4 text-sm font-semibold text-sobre-acento disabled:opacity-50">
            <Plus className="size-4" aria-hidden />
            Cupón
          </button>
        )}
      </div>
      <p className="mt-1 text-tinta-suave">El cliente escribe el código al confirmar. Descuenta de los productos, no del envío.</p>
      {general && (
        <p role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {general}
        </p>
      )}
      {creando && <Formulario hoy={hoy} errores={errores} enviando={enviando} onCancelar={() => setCreando(false)} onErrores={setErrores} onGuardar={(datos) => accion(() => llamarApi("POST", RUTA, datos))} />}
      {cupones.length === 0 && !creando && <p className="mt-6 rounded-tarjeta border border-dashed border-linea p-6 text-center text-tinta-suave">Todavía no tenés cupones. Mientras no haya uno activo, el cliente no ve el campo.</p>}
      {cupones.length > 0 && (
        <ul className="mt-4 divide-y divide-linea rounded-tarjeta border border-linea bg-superficie">
          {cupones.map((c) => {
            const vencido = c.expiresOn !== null && c.expiresOn < hoy;
            const agotado = c.maxUses !== null && c.usedCount >= c.maxUses;
            const estado = !c.isActive ? "Apagado" : vencido ? "Vencido" : agotado ? "Sin usos" : "Activo";
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 px-4 py-3">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold">
                    {c.code} <span className={`ml-1 text-sm font-medium ${estado === "Activo" ? "text-emerald-700" : "text-tinta-suave"}`}>{estado}</span>
                  </p>
                  <p className="text-sm text-tinta-suave">
                    {[
                      textoCupon(c),
                      c.minOrderCents > 0 && `desde ${formatearPesos(c.minOrderCents)}`,
                      c.oncePerCustomer && "uno por persona",
                      c.expiresOn && `hasta el ${fechaCorta(c.expiresOn)}`,
                      c.maxUses === null ? `usado ${c.usedCount} ${c.usedCount === 1 ? "vez" : "veces"}` : `usado ${c.usedCount} de ${c.maxUses}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="flex">
                  <Icono etiqueta={c.isActive ? `Apagar ${c.code}` : `Activar ${c.code}`} disabled={enviando} onClick={() => accion(() => llamarApi("PATCH", `${RUTA}/${c.id}`, { isActive: !c.isActive }))}>
                    {c.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </Icono>
                  <Icono
                    etiqueta={`Borrar ${c.code}`}
                    disabled={enviando}
                    onClick={() => {
                      if (window.confirm(`¿Borrar el cupón ${c.code}? Los pedidos que ya lo usaron no cambian.`)) accion(() => llamarApi("DELETE", `${RUTA}/${c.id}`));
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Icono>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Icono({ etiqueta, onClick, disabled, children }: { etiqueta: string; onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} disabled={disabled} onClick={onClick} className="grid size-11 place-items-center rounded-full text-tinta-suave hover:bg-realce disabled:opacity-40">
      {children}
    </button>
  );
}

function Formulario({
  hoy,
  errores,
  enviando,
  onGuardar,
  onCancelar,
  onErrores,
}: {
  hoy: string;
  errores: Record<string, string>;
  enviando: boolean;
  onGuardar: (datos: unknown) => void;
  onCancelar: () => void;
  onErrores: (errores: Record<string, string>) => void;
}) {
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<TipoCupon>("PERCENT");
  const [valor, setValor] = useState("");
  const [minimo, setMinimo] = useState("");
  const [usos, setUsos] = useState("");
  const [vence, setVence] = useState("");
  const [unoPorPersona, setUno] = useState(false);
  const error = (clave: string) => errores[clave] && <p className="mt-1 text-sm text-red-700">{errores[clave]}</p>;

  function guardar() {
    const value = kind === "PERCENT" ? Number(valor.replace(/\D/g, "")) || null : pesosACentavos(valor);
    const minOrderCents = pesosACentavos(minimo || "0");
    if (value === null || minOrderCents === null) {
      return onErrores({ ...(value === null && { value: kind === "PERCENT" ? "Ingresá el porcentaje, por ejemplo 10." : "Ingresá un importe, por ejemplo 2.000." }), ...(minOrderCents === null && { minOrderCents: "Ingresá un importe, por ejemplo 10.000." }) });
    }
    onGuardar({ code, kind, value, minOrderCents, maxUses: usos ? Number(usos) : null, oncePerCustomer: unoPorPersona, expiresOn: vence || null });
  }

  return (
    <form
      method="post"
      noValidate
      className="mt-4 grid gap-4 rounded-tarjeta border border-linea bg-superficie p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <label className="sm:col-span-2">
        <span className="font-medium">Código</span>
        <input value={code} onChange={(e) => setCode(normalizarCodigo(e.target.value))} maxLength={20} placeholder="HOLA10" autoComplete="off" spellCheck={false} className={CAMPO} />
        {error("code")}
      </label>
      <label>
        <span className="font-medium">Descuento</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as TipoCupon)} className={CAMPO}>
          <option value="PERCENT">Porcentaje</option>
          <option value="AMOUNT">Importe fijo</option>
        </select>
      </label>
      <label>
        <span className="font-medium">{kind === "PERCENT" ? "Porcentaje (%)" : "Importe ($)"}</span>
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder={kind === "PERCENT" ? "10" : "2.000"} className={CAMPO} />
        {error("value")}
      </label>
      <label>
        <span className="font-medium">Compra mínima ($)</span>
        <span className="ml-2 text-sm text-tinta-suave">Opcional</span>
        <input value={minimo} onChange={(e) => setMinimo(e.target.value)} inputMode="decimal" className={CAMPO} />
        {error("minOrderCents")}
      </label>
      <label>
        <span className="font-medium">Cantidad de usos</span>
        <span className="ml-2 text-sm text-tinta-suave">Vacío = sin límite</span>
        <input value={usos} onChange={(e) => setUsos(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={CAMPO} />
        {error("maxUses")}
      </label>
      <label>
        <span className="font-medium">Último día</span>
        <span className="ml-2 text-sm text-tinta-suave">Vacío = no vence</span>
        <input type="date" value={vence} min={hoy} onChange={(e) => setVence(e.target.value)} className={CAMPO} />
        {error("expiresOn")}
      </label>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 sm:mt-6">
        <input type="checkbox" checked={unoPorPersona} onChange={(e) => setUno(e.target.checked)} className="size-5 shrink-0 accent-[var(--primary)]" />
        <span>
          Uno por persona
          <span className="block text-sm text-tinta-suave">Se controla por número de celular.</span>
        </span>
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={enviando} className="h-12 flex-1 rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-50">
          {enviando ? "Guardando…" : "Crear cupón"}
        </button>
        <button type="button" onClick={onCancelar} className="h-12 rounded-full border border-linea px-5">
          Cancelar
        </button>
      </div>
    </form>
  );
}
