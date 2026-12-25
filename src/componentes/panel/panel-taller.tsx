"use client";

import { Bell, BellOff, Bike, ClipboardList, MessageCircle, Smartphone, Store, Tablet, Tags, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { ReparacionPanel } from "@/modulos/reparaciones";
import { nombreEquipo } from "@/modulos/reparaciones/equipos";
import { ACCION_REPARACION, ETIQUETA_REPARACION, MOTIVOS_REPARACION, puedePresupuestarse, quedoSinArreglo, REPARACIONES_ACTIVAS, siguientePaso, type EstadoReparacion, type ItemPresupuesto, type MotivoReparacion } from "@/modulos/reparaciones/estados";
import { mensajeReparacion } from "@/modulos/reparaciones/mensajes";
import { enlaceWhatsApp } from "@/modulos/whatsapp";
import { activarSonido, sonidoActivo } from "./alerta-sonido";
import { ErrorApi, llamarApi } from "./api";
import { FormularioPresupuesto, PresupuestoEnviado } from "./presupuesto-taller";
import { useTaller } from "./use-taller";

const TITULO: Partial<Record<EstadoReparacion, string>> = { REQUESTED: "Nuevas", RECEIVED: "En el local", REPAIRING: "En reparación", READY: "Listas para entregar" };

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

const avisoPedidos = (n: number, que: string) => (n === 1 ? `Hay 1 pedido ${que}` : `Hay ${n} pedidos ${que}`);

/** El Taller: las reparaciones por estado, de la que hay que recibir a la que hay que entregar. */
export function PanelTaller() {
  const { reparaciones, negocio, trabajos, pedidos, cargado, sinConexion, actualizar, consultar } = useTaller();
  const [sonido, setSonido] = useState(false);
  const [aviso, setAviso] = useState("");
  const nuevas = reparaciones.filter((r) => r.status === "REQUESTED").length;

  useEffect(() => {
    document.title = nuevas ? `(${nuevas}) Taller · Panel` : "Taller · Panel";
  }, [nuevas]);

  /** true si salió bien. */
  async function accion(ruta: "advance" | "cancel" | "quote" | "quote/answer", r: ReparacionPanel, cuerpo: object = {}): Promise<boolean> {
    setAviso("");
    try {
      actualizar((await llamarApi<{ repair: ReparacionPanel }>("POST", `/api/v1/admin/repairs/${r.id}/${ruta}`, ruta === "quote/answer" ? cuerpo : { expectedStatus: r.status, ...cuerpo })).repair);
      return true;
    } catch (e) {
      setAviso(e instanceof ErrorApi ? (Object.values(e.fields)[0] ?? e.message) : "Ocurrió un error.");
      if (e instanceof ErrorApi && e.code === "STATUS_CONFLICT") consultar();
      return false;
    }
  }

  const terminadas = reparaciones.filter((r) => !REPARACIONES_ACTIVAS.includes(r.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const conSonido = sonido && sonidoActivo();

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="titulo mr-auto text-[1.9rem]">Taller</h1>
        <button
          type="button"
          onClick={async () => setSonido(await activarSonido())}
          className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ${conSonido ? "bg-emerald-50 text-emerald-800" : "bg-amber-100 text-amber-900"}`}
        >
          {conSonido ? <Bell className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
          {conSonido ? "Sonido activado" : "Activar sonido"}
        </button>
        <Link href="/admin/reparaciones/trabajos" className="inline-flex h-11 items-center gap-2 rounded-full border border-linea bg-superficie px-4 text-sm font-medium">
          <Tags className="size-4" aria-hidden />
          Trabajos y precios
        </Link>
      </div>

      {sinConexion && (
        <p role="alert" className="mt-3 flex items-center gap-2 rounded-tarjeta bg-amber-100 px-4 py-3 text-sm text-amber-900">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Sin conexión. Los cambios de estado están bloqueados.
        </p>
      )}
      {aviso && (
        <p role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {aviso}
        </p>
      )}
      {pedidos.porEmpezar > 0 && (
        <Link href="/admin" className="mt-3 flex min-h-12 items-center gap-3 rounded-tarjeta border-2 border-acento bg-superficie px-4 font-semibold">
          <ClipboardList className="size-5" aria-hidden />
          {pedidos.pendientes > 0 ? avisoPedidos(pedidos.pendientes, "sin confirmar") : avisoPedidos(pedidos.porEmpezar, "por empezar")}
        </Link>
      )}

      {cargado && terminadas.length === reparaciones.length && <p className="mt-8 text-center text-tinta-suave">No hay reparaciones en curso. Las que pidan desde la tienda aparecen acá.</p>}

      <div className="mt-5 flex flex-col gap-6">
        {REPARACIONES_ACTIVAS.map((estado) => {
          const lista = reparaciones.filter((r) => r.status === estado).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          if (!lista.length) return null;
          return (
            <section key={estado} aria-labelledby={`taller-${estado}`}>
              <h2 id={`taller-${estado}`} className="titulo mb-2.5 flex items-center gap-2 text-[1.25rem]">
                {TITULO[estado]}
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-realce px-1.5 font-cuerpo text-sm font-semibold tabular-nums tracking-normal">{lista.length}</span>
              </h2>
              <ul className="flex flex-col gap-3">
                {lista.map((r) => (
                  <li key={r.id}>
                    <Tarjeta
                      reparacion={r}
                      negocio={negocio}
                      trabajos={trabajos}
                      bloqueada={sinConexion}
                      onAvanzar={() => accion("advance", r)}
                      onCancelar={(reason, note) => accion("cancel", r, { reason, note })}
                      onPresupuestar={(datos) => accion("quote", r, datos)}
                      onResponder={(approve) => accion("quote/answer", r, { approve, quotedAt: r.quote?.quotedAt })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {terminadas.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer py-2 font-semibold">Terminadas en los últimos 7 días ({terminadas.length})</summary>
          <ul className="mt-2 divide-y divide-linea rounded-tarjeta border border-linea bg-superficie">
            {terminadas.map((r) => (
              <li key={r.id} className="flex min-h-12 items-center gap-3 px-4 py-2">
                <span className="titulo text-[1.1rem] !leading-none">{r.code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {nombreEquipo(r)}
                  </span>
                  <span className={`block text-sm ${r.status === "CANCELLED" ? "text-red-700" : "text-tinta-suave"}`}>
                    {ETIQUETA_REPARACION[r.status]}
                    {r.cancelReason && `: ${MOTIVOS_REPARACION[r.cancelReason].toLowerCase()}`}
                    {r.warrantyUntil && ` · Garantía hasta el ${r.warrantyUntil.split("-").reverse().join("/")}`}
                  </span>
                </span>
                <span className="tabular-nums">{r.items.length ? formatearPesos(r.totalCents) : "—"}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Tarjeta({
  reparacion: r,
  negocio,
  trabajos,
  bloqueada,
  onAvanzar,
  onCancelar,
  onPresupuestar,
  onResponder,
}: {
  reparacion: ReparacionPanel;
  negocio: { slug: string; name: string; address: string | null } | null;
  trabajos: ItemPresupuesto[];
  bloqueada: boolean;
  onAvanzar: () => Promise<boolean>;
  onCancelar: (motivo: MotivoReparacion, nota: string | null) => Promise<boolean>;
  onPresupuestar: (datos: { items: ItemPresupuesto[]; note: string | null }) => Promise<boolean>;
  onResponder: (aprobar: boolean) => Promise<boolean>;
}) {
  const [enviando, setEnviando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState<MotivoReparacion | "">("");
  const [nota, setNota] = useState("");
  const [presupuestando, setPresupuestando] = useState(false);
  const esperando = r.quote?.status === "PENDING" && puedePresupuestarse(r.status);
  const sinArreglo = puedePresupuestarse(r.status) && quedoSinArreglo({ quoteStatus: r.quote?.status ?? null, items: r.items });
  const paso = esperando || sinArreglo ? null : siguientePaso(r.status);
  const Icono = r.deviceType === "PHONE" ? Smartphone : Tablet;

  async function ejecutar(llamada: () => Promise<boolean>) {
    setEnviando(true);
    const bien = await llamada();
    setEnviando(false);
    return bien;
  }

  return (
    <article className={`comanda rounded-tarjeta bg-superficie p-4 ${r.status === "REQUESTED" ? "nueva" : ""}`} aria-label={`Reparación ${r.code}`}>
      <div className="flex items-start gap-3">
        <span className="titulo text-[1.75rem] !leading-none">{r.code}</span>
        <span className="ml-auto text-right text-sm text-tinta-suave">{fecha(r.createdAt)}</span>
      </div>
      <h3 className="mt-2 flex items-center gap-2 text-[17px] font-semibold">
        <Icono className="size-5 shrink-0" aria-hidden />
        {nombreEquipo(r)}
      </h3>
      <p className="mt-2 rounded-tarjeta bg-amber-50 px-3 py-2 text-[15px] text-amber-950">
        {r.fault}
        {r.details && <span className="mt-1 block text-sm">{r.details}</span>}
      </p>

      <ul className="mt-3 text-[15px]">
        {r.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-1">
            <span>{i.name}</span>
            <span className="tabular-nums">{formatearPesos(i.priceCents)}</span>
          </li>
        ))}
        {r.items.length === 0 && (
          <li className="py-1 font-semibold">
            {r.quote ? "Sin trabajos aceptados todavía." : "No sabe qué tiene: hay que revisarlo y pasarle el precio."}
            {r.diagnosisFeeCents > 0 && <span className="block text-sm font-normal text-tinta-suave">Diagnóstico: {formatearPesos(r.diagnosisFeeCents)} si no hace el arreglo.</span>}
          </li>
        )}
        {r.pickupFeeCents > 0 && (
          <li className="flex justify-between gap-3 py-1 text-tinta-suave">
            <span>Retiro a domicilio</span>
            <span className="tabular-nums">{formatearPesos(r.pickupFeeCents)}</span>
          </li>
        )}
        {r.items.length > 0 && (
          <li className="mt-1 flex justify-between gap-3 border-t border-linea pt-2 font-bold">
            <span>Total</span>
            <span className="tabular-nums">{formatearPesos(r.totalCents)}</span>
          </li>
        )}
      </ul>

      {r.quote && !presupuestando && <PresupuestoEnviado quote={r.quote} bloqueado={bloqueada || enviando} onResponder={(aprobar) => ejecutar(() => onResponder(aprobar))} />}

      <div className="mt-3 flex items-start gap-2 border-t border-linea pt-3 text-[15px]">
        {r.intake === "HOME_PICKUP" ? <Bike className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Store className="mt-0.5 size-4 shrink-0" aria-hidden />}
        <div className="min-w-0">
          <p>
            <span className="font-medium">{r.customerName ?? "Datos anonimizados"}</span>
            {r.customerPhone && (
              <a href={`tel:${r.customerPhone}`} className="ml-2 underline">
                {r.customerPhone}
              </a>
            )}
          </p>
          <p className="text-tinta-suave">
            {r.intake === "DROP_OFF" ? "Lo trae al local" : `Buscarlo en ${[r.address?.neighborhood, r.address?.street].filter(Boolean).join(", ")}${r.address?.reference ? ` (${r.address.reference})` : ""}`}
          </p>
        </div>
      </div>

      {presupuestando ? (
        <FormularioPresupuesto
          reparacion={r}
          sugeridos={trabajos}
          enviando={bloqueada || enviando}
          onVolver={() => setPresupuestando(false)}
          onEnviar={async (datos) => {
            if (await ejecutar(() => onPresupuestar(datos))) setPresupuestando(false);
          }}
        />
      ) : cancelando ? (
        <form
          method="post"
          className="mt-3 flex flex-col gap-2 rounded-tarjeta border border-red-200 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (motivo) ejecutar(() => onCancelar(motivo, nota || null));
          }}
        >
          <label className="text-sm font-medium" htmlFor={`motivo-${r.id}`}>
            Motivo
          </label>
          <select id={`motivo-${r.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoReparacion)} className="h-11 rounded-tarjeta border border-linea bg-superficie px-3">
            <option value="">Elegí un motivo</option>
            {Object.entries(MOTIVOS_REPARACION).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Nota (opcional)" aria-label="Nota de la cancelación" className="h-11 rounded-tarjeta border border-linea bg-superficie px-3" />
          <div className="flex gap-2">
            <button type="submit" disabled={!motivo || bloqueada || enviando} className="h-11 flex-1 rounded-full bg-red-600 font-semibold text-white disabled:opacity-40">
              Cancelar reparación
            </button>
            <button type="button" onClick={() => setCancelando(false)} className="h-11 rounded-full border border-linea px-4">
              Volver
            </button>
          </div>
        </form>
      ) : (
        <>
          {paso && (
            <button type="button" disabled={bloqueada || enviando} onClick={() => ejecutar(onAvanzar)} className="mt-3 h-12 w-full rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-40">
              {ACCION_REPARACION[paso]}
            </button>
          )}
          {sinArreglo && (
            <button type="button" disabled={bloqueada || enviando} onClick={() => ejecutar(() => onCancelar("CUSTOMER_REQUEST", "No aceptó el presupuesto"))} className="mt-3 h-12 w-full rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-40">
              Devolví el equipo
            </button>
          )}
          {puedePresupuestarse(r.status) && (
            <button type="button" disabled={bloqueada} onClick={() => setPresupuestando(true)} className="mt-2 h-11 w-full rounded-full border border-linea font-medium disabled:opacity-40">
              {esperando ? "Cambiar el presupuesto" : r.quote ? "Mandar otro presupuesto" : "Mandar presupuesto"}
            </button>
          )}
          <div className="mt-2 flex gap-2">
            {negocio && r.customerPhone && (
              <a
                href={enlaceWhatsApp(r.customerPhone, mensajeReparacion(r, negocio, `${window.location.origin}/${negocio.slug}/reparacion/${r.publicToken}`))}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-emerald-200 px-4 text-sm font-medium text-emerald-800"
              >
                <MessageCircle className="size-4" aria-hidden />
                WhatsApp
              </a>
            )}
            <button type="button" disabled={bloqueada} onClick={() => setCancelando(true)} className="h-11 rounded-full px-4 text-sm font-medium text-red-700 disabled:opacity-40">
              Cancelar
            </button>
          </div>
        </>
      )}
    </article>
  );
}
