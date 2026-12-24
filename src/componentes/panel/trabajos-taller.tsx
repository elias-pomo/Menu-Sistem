"use client";

import { ArrowLeft, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos, pesosACentavos } from "@/lib/dinero";
import type { TrabajoPanel } from "@/modulos/reparaciones";
import { ErrorApi, llamarApi } from "./api";

const CAMPO = "mt-1 h-12 w-full rounded-tarjeta border border-linea bg-superficie px-3";
const RUTA = "/api/v1/admin/repair-services";

/** Trabajos del servicio técnico con su precio: es la lista que ve el cliente al pedir una reparación. */
export function TrabajosTaller({ trabajos, puedeEditar }: { trabajos: TrabajoPanel[]; puedeEditar: boolean }) {
  const router = useRouter();
  const hidratado = useHidratado();
  /** Id del que se edita, "nuevo", o null. */
  const [editando, setEditando] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function accion(llamada: () => Promise<unknown>) {
    setError("");
    setEnviando(true);
    try {
      await llamada();
      setEditando(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof ErrorApi ? (Object.values(e.fields)[0] ?? e.message) : "Ocurrió un error.");
    }
    setEnviando(false);
  }

  const formulario = (t: TrabajoPanel | null) => (
    <Formulario
      trabajo={t}
      enviando={enviando}
      onCancelar={() => setEditando(null)}
      onError={setError}
      onGuardar={(datos) => accion(() => (t ? llamarApi("PATCH", `${RUTA}/${t.id}`, datos) : llamarApi("POST", RUTA, datos)))}
    />
  );

  return (
    <section>
      <Link href="/admin/reparaciones" className="inline-flex h-11 items-center gap-2 text-sm font-medium text-tinta-suave">
        <ArrowLeft className="size-4" aria-hidden />
        Taller
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="titulo mr-auto text-[1.9rem]">Trabajos y precios</h1>
        {puedeEditar && editando !== "nuevo" && (
          <button type="button" disabled={!hidratado} onClick={() => setEditando("nuevo")} className="inline-flex h-11 items-center gap-2 rounded-full bg-acento px-4 text-sm font-semibold text-sobre-acento disabled:opacity-50">
            <Plus className="size-4" aria-hidden />
            Trabajo
          </button>
        )}
      </div>
      <p className="mt-1 text-tinta-suave">Es la lista que ve el cliente. Cambiar un precio no toca las reparaciones ya pedidas.</p>
      {error && (
        <p role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {editando === "nuevo" && <div className="mt-4 rounded-tarjeta border border-linea bg-superficie p-4">{formulario(null)}</div>}
      {trabajos.length === 0 && editando !== "nuevo" && <p className="mt-6 rounded-tarjeta border border-dashed border-linea p-6 text-center text-tinta-suave">Todavía no cargaste trabajos. Mientras tanto, el cliente solo puede pedir que revisen el equipo.</p>}
      {trabajos.length > 0 && (
        <ul className="mt-4 divide-y divide-linea rounded-tarjeta border border-linea bg-superficie">
          {trabajos.map((t) =>
            editando === t.id ? (
              <li key={t.id} className="p-4">
                {formulario(t)}
              </li>
            ) : (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2">
                <div className="min-w-40 flex-1 py-1">
                  <p className={`font-medium ${t.isActive ? "" : "text-tinta-suave"}`}>
                    {t.name}
                    {!t.isActive && <span className="ml-2 text-sm font-normal">(oculto)</span>}
                  </p>
                  {t.description && <p className="text-sm text-tinta-suave">{t.description}</p>}
                </div>
                <span className="font-semibold tabular-nums">{formatearPesos(t.priceCents)}</span>
                {puedeEditar && (
                  <span className="flex">
                    <Icono etiqueta={`Editar ${t.name}`} onClick={() => setEditando(t.id)}>
                      <Pencil className="size-4" />
                    </Icono>
                    <Icono etiqueta={t.isActive ? `Ocultar ${t.name}` : `Mostrar ${t.name}`} onClick={() => accion(() => llamarApi("PATCH", `${RUTA}/${t.id}`, { isActive: !t.isActive }))}>
                      {t.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    </Icono>
                    <Icono
                      etiqueta={`Archivar ${t.name}`}
                      onClick={() => {
                        if (window.confirm(`¿Archivar "${t.name}"? Deja de ofrecerse. Las reparaciones ya pedidas no cambian.`)) accion(() => llamarApi("DELETE", `${RUTA}/${t.id}`));
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Icono>
                  </span>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function Icono({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} onClick={onClick} className="grid size-11 place-items-center rounded-full text-tinta-suave hover:bg-realce">
      {children}
    </button>
  );
}

function Formulario({
  trabajo,
  enviando,
  onGuardar,
  onCancelar,
  onError,
}: {
  trabajo: TrabajoPanel | null;
  enviando: boolean;
  onGuardar: (datos: { name: string; description: string | null; priceCents: number }) => void;
  onCancelar: () => void;
  onError: (mensaje: string) => void;
}) {
  const [name, setName] = useState(trabajo?.name ?? "");
  const [description, setDescription] = useState(trabajo?.description ?? "");
  const [precio, setPrecio] = useState(trabajo ? String(trabajo.priceCents / 100).replace(".", ",") : "");
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const priceCents = pesosACentavos(precio);
        if (priceCents === null) return onError("Ingresá un precio válido, por ejemplo 45.000.");
        onGuardar({ name, description: description || null, priceCents });
      }}
    >
      <label>
        <span className="text-sm font-medium">Trabajo</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Cambio de pantalla" className={CAMPO} />
      </label>
      <label>
        <span className="text-sm font-medium">Detalle</span>
        <span className="ml-2 text-sm text-tinta-suave">Opcional</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Incluye el repuesto y la colocación" className={CAMPO} />
      </label>
      <label>
        <span className="text-sm font-medium">Precio</span>
        <input value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" placeholder="45.000" className={CAMPO} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className="h-11 flex-1 rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-50">
          {enviando ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" onClick={onCancelar} className="h-11 rounded-full border border-linea px-4">
          Cancelar
        </button>
      </div>
    </form>
  );
}
