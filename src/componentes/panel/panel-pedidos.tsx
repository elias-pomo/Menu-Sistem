"use client";

import { AlertTriangle, Banknote, Bike, Clock, Landmark, MapPin, Plus, Printer, Store, WifiOff, Wrench, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos } from "@/lib/dinero";
import { enlaceMapa } from "@/lib/ubicacion";
import { lineaDireccion } from "@/modulos/pedidos/direccion";
import { MOTIVOS_CANCELACION, type MotivoCancelacion } from "@/modulos/pedidos/motivos";
import { ETIQUETA_ORIGEN } from "@/modulos/pedidos/origen";
import { textoCantidad } from "@/modulos/pedidos/peso";
import { ETIQUETA_ACCION, ETIQUETA_ESTADO, siguienteEstado, type EstadoPedido } from "@/modulos/pedidos/estados";
import { enlaceCompartirWhatsApp, mensajeParaRepartidor } from "@/modulos/whatsapp/mensajes";
import type { PedidoPanel } from "@/modulos/pedidos";
import { sonarPedidoNuevo, useConfigSonido } from "./alerta-sonido";
import { ErrorApi, llamarApi } from "./api";
import { BotonAvisos } from "./boton-avisos";
import { BotonSonido } from "./boton-sonido";
import { BotonWhatsapp, type NegocioPanel } from "./boton-whatsapp";
import { PausaPedidos } from "./pausa-pedidos";
import { REPETIR_CADA_MS } from "./sonidos";
import { TicketPedido } from "./ticket-pedido";
import { useImpresion } from "./use-impresion";
import { usePedidos } from "./use-pedidos";

/** En la compu, cada columna queda fija en su lugar; en el celular van una abajo de la otra. */
const COLUMNAS: { estado: EstadoPedido; titulo: string }[][] = [
  [{ estado: "PENDING", titulo: "Nuevos" }],
  [{ estado: "CONFIRMED", titulo: "Confirmados" }],
  [{ estado: "PREPARING", titulo: "En preparación" }],
  [
    { estado: "READY", titulo: "Listos" },
    { estado: "ON_THE_WAY", titulo: "En camino" },
  ],
];
const EN_CURSO = COLUMNAS.flat().map((s) => s.estado);
const MINUTOS = [15, 30, 45, 60];
/** Productos que se ven en la tarjeta sin abrir el pedido. */
const MAX_EN_TARJETA = 8;

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
const minutosDesde = (iso: string, ahora: number) => Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 60_000));

const textoPago = (p: PedidoPanel) =>
  p.paymentMethod === "CASH" ? `Efectivo${p.cashChangeForCents ? ` · paga con ${formatearPesos(p.cashChangeForCents)}` : ""}` : "Transferencia";

/** Pantalla de pedidos del panel (RF-022 a RF-029, sección 10 del plan). */
export function PanelPedidos({ clavePush }: { clavePush: string | null }) {
  const { pedidos, resumen, config, ultimaActualizacion, sinConexion, actualizarPedido, consultar } = usePedidos();
  const hidratado = useHidratado();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const impresion = useImpresion(pedidos, config.negocio?.name ?? "");
  const [ahora, setAhora] = useState(() => Date.now());

  // Reloj para la antigüedad y los demorados.
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const pendientes = pedidos.filter((p) => p.status === "PENDING").length;
  useEffect(() => {
    document.title = pendientes ? `(${pendientes}) Pedidos · Panel` : "Pedidos · Panel";
  }, [pendientes]);

  // Vuelve a sonar hasta que se confirme. Con un pedido nuevo abierto se calla: ya lo están atendiendo.
  const { tipo, repetir } = useConfigSonido();
  const atendiendo = pedidos.some((p) => p.id === abierto && p.status === "PENDING");
  const insistir = repetir && tipo !== "ninguno" && pendientes > 0 && !atendiendo;
  useEffect(() => {
    if (!insistir) return;
    const t = window.setInterval(sonarPedidoNuevo, REPETIR_CADA_MS);
    return () => window.clearInterval(t);
  }, [insistir]);

  async function accion(llamada: () => Promise<{ order: PedidoPanel }>) {
    setAviso("");
    try {
      actualizarPedido((await llamada()).order);
    } catch (err) {
      if (err instanceof ErrorApi && err.code === "STATUS_CONFLICT") {
        setAviso("Otro usuario ya cambió este pedido. Se actualizó la lista.");
        consultar();
      } else setAviso(err instanceof ErrorApi ? err.message : "Ocurrió un error.");
      throw err;
    }
  }

  const avanzar = (p: PedidoPanel, minutos?: number) => {
    const destino = siguienteEstado(p.status, p.fulfillment);
    if (!destino) return Promise.resolve();
    return accion(() =>
      llamarApi("POST", `/api/v1/admin/orders/${p.id}/transition`, { toStatus: destino, expectedStatus: p.status, estimatedMinutes: minutos ?? null }),
    ).catch(() => {});
  };

  const activos = pedidos.filter((p) => EN_CURSO.includes(p.status));
  const terminados = pedidos.filter((p) => p.status === "DELIVERED" || p.status === "CANCELLED").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const seleccionado = pedidos.find((p) => p.id === abierto) ?? null;
  const bloqueado = sinConexion || !hidratado;
  // Lo que sale por la ventana de impresión: la comanda que toca o, si no, el pedido abierto.
  const enPapel = impresion.ticket ?? seleccionado;

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto titulo text-[1.9rem]">Pedidos</h1>
        <Link href="/admin/pedidos/nuevo" className="inline-flex h-11 items-center gap-2 rounded-full bg-acento px-4 text-sm font-semibold text-sobre-acento">
          <Plus className="size-4" aria-hidden />
          Nuevo pedido
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <BotonSonido />
        <BotonAvisos clavePublica={clavePush} soloSiFalta />
        <Link
          href="/admin/ajustes/impresora"
          className={`inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium sm:px-4 ${impresion.automatica ? "bg-emerald-50 text-emerald-800" : "border border-linea bg-superficie max-sm:hidden"}`}
        >
          <Printer className="size-4" aria-hidden />
          <span className="max-sm:sr-only">{impresion.automatica ? "Imprime al confirmar" : "Impresora"}</span>
        </Link>
        <PausaPedidos aceptando={config.acceptingOrders} onCambio={() => consultar()} />
      </div>
      {sinConexion && (
        <p role="alert" className="mt-3 flex items-center gap-2 rounded-tarjeta bg-amber-100 px-4 py-3 text-sm text-amber-900">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Sin conexión{ultimaActualizacion ? `, mostrando datos de las ${hora(ultimaActualizacion.toISOString())}` : ""}. Los cambios de estado están bloqueados.
        </p>
      )}
      {aviso && (
        <p role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {aviso}
        </p>
      )}

      {impresion.error && (
        <div role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{impresion.error}</p>
          {impresion.fallidos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {impresion.fallidos.map((p) => (
                <button key={p.id} type="button" onClick={() => impresion.imprimir(p)} className="h-11 rounded-full border border-red-200 px-4 font-semibold">
                  Imprimir {p.code}
                </button>
              ))}
              <button type="button" onClick={impresion.descartar} className="h-11 px-3 font-medium underline underline-offset-4">
                Descartar
              </button>
            </div>
          )}
        </div>
      )}

      {config.reparacionesNuevas > 0 && (
        <Link href="/admin/reparaciones" className="mt-3 flex min-h-12 items-center gap-3 rounded-tarjeta border-2 border-acento bg-superficie px-4 font-semibold">
          <Wrench className="size-5" aria-hidden />
          {config.reparacionesNuevas === 1 ? "Hay 1 reparación nueva en el Taller" : `Hay ${config.reparacionesNuevas} reparaciones nuevas en el Taller`}
        </Link>
      )}

      <div className="flex flex-col">
        {/* En el celular va después de los pedidos: lo primero es atenderlos.
            Las ventas se llevan el lugar que necesiten: con letra ancha y siete cifras no entran en un cuarto. */}
        {resumen && (
          <dl className="mt-6 grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(max-content,1.2fr)] gap-2 text-center max-md:order-1 md:mt-4">
            {(
              [
                ["Hoy", resumen.recibidos],
                ["Entregados", resumen.entregados],
                ["Cancelados", resumen.cancelados],
                ["Ventas", formatearPesos(resumen.ventasCents)],
              ] as const
            ).map(([titulo, valor]) => (
              <div key={titulo} className="resumen-dia rounded-tarjeta border border-linea bg-superficie px-1 py-3">
                <dt className="text-xs text-tinta-suave">{titulo}</dt>
                <dd className="titulo mt-1 whitespace-nowrap text-[1.15rem] tabular-nums horno:text-[0.95rem]">{valor}</dd>
              </div>
            ))}
          </dl>
        )}

        {ultimaActualizacion && activos.length === 0 && <p className="mt-8 text-center text-tinta-suave">Todavía no hay pedidos activos.</p>}

        {activos.length > 0 && (
          <div className="mt-5 grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-4">
            {COLUMNAS.map((columna) => {
              const secciones = columna
                .map((s) => ({ ...s, lista: activos.filter((p) => p.status === s.estado).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }))
                .filter((s, i) => s.lista.length > 0 || (i === 0 && !activos.some((p) => columna.some((c) => c.estado === p.status))));
              return (
                <div key={columna[0].estado} className={`flex min-w-0 flex-col gap-5 ${secciones[0].lista.length ? "" : "max-lg:hidden"}`}>
                  {secciones.map(({ estado, titulo, lista }) => (
                    <section key={estado} aria-labelledby={`seccion-${estado}`}>
                      <h2 id={`seccion-${estado}`} className="titulo mb-2.5 flex items-center gap-2 text-[1.25rem]">
                        {titulo}
                        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-realce px-1.5 font-cuerpo text-sm font-semibold tabular-nums tracking-normal">{lista.length}</span>
                      </h2>
                      {lista.length === 0 && <p className="rounded-tarjeta border border-dashed border-linea px-4 py-6 text-center text-sm text-tinta-suave">Ninguno por ahora</p>}
                      <ul className="flex flex-col gap-3">
                        {lista.map((p) => (
                          <li key={p.id}>
                            <TarjetaPedido
                              pedido={p}
                              ahora={ahora}
                              alertaMin={config.pendingAlertMinutes}
                              bloqueado={bloqueado}
                              onAvanzar={(minutos) => avanzar(p, minutos)}
                              onAbrir={() => setAbierto(p.id)}
                              negocio={config.negocio}
                            />
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {terminados.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer py-2 font-semibold">Terminados hoy ({terminados.length})</summary>
          <ul className="mt-2 divide-y divide-linea rounded-tarjeta border border-linea bg-superficie">
            {terminados.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setAbierto(p.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left">
                  <span className="titulo text-[1.1rem] !leading-none">{p.code}</span>
                  <span className="flex-1 truncate">{p.customerName ?? "—"}</span>
                  <span className={`text-sm ${p.status === "CANCELLED" ? "text-red-700" : "text-tinta-suave"}`}>{ETIQUETA_ESTADO[p.status]}</span>
                  <span className="tabular-nums">{formatearPesos(p.totalCents)}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {seleccionado && (
        <DetallePedido
          pedido={seleccionado}
          bloqueado={bloqueado}
          onCerrar={() => setAbierto(null)}
          onAvanzar={(minutos) => avanzar(seleccionado, minutos)}
          onAccion={accion}
          onImprimir={() => impresion.imprimir(seleccionado)}
          negocio={config.negocio}
        />
      )}
      {enPapel && <TicketPedido pedido={enPapel} local={config.negocio?.name ?? ""} />}
    </section>
  );
}

function Demora({ pedido, ahora, alertaMin }: { pedido: PedidoPanel; ahora: number; alertaMin: number }) {
  // RN-16: pendiente sin respuesta, o más tiempo que el estimado. No es un estado: solo un aviso.
  const pendienteDemorado = pedido.status === "PENDING" && minutosDesde(pedido.createdAt, ahora) >= alertaMin;
  const pasado = pedido.confirmedAt && pedido.estimatedMinutes && minutosDesde(pedido.confirmedAt, ahora) > pedido.estimatedMinutes;
  if (!pendienteDemorado && !pasado) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
      <AlertTriangle className="size-3" aria-hidden />
      Demorado
    </span>
  );
}

function Minutos({ bloqueado, onElegir }: { bloqueado: boolean; onElegir: (minutos: number) => void }) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-2">
      {MINUTOS.map((m) => (
        <button key={m} type="button" disabled={bloqueado} onClick={() => onElegir(m)} className="h-11 rounded-tarjeta border border-linea bg-superficie font-semibold disabled:opacity-40">
          {m}′
        </button>
      ))}
    </div>
  );
}

function TarjetaPedido({
  pedido: p,
  ahora,
  alertaMin,
  bloqueado,
  onAvanzar,
  onAbrir,
  negocio,
}: {
  pedido: PedidoPanel;
  ahora: number;
  alertaMin: number;
  bloqueado: boolean;
  onAvanzar: (minutos?: number) => Promise<void>;
  onAbrir: () => void;
  negocio: NegocioPanel | null;
}) {
  const [eligiendo, setEligiendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const destino = siguienteEstado(p.status, p.fulfillment);
  const notas = [p.note, ...p.items.map((i) => i.note && `${i.name}: ${i.note}`)].filter(Boolean);

  const ejecutar = async (minutos?: number) => {
    setEnviando(true);
    await onAvanzar(minutos);
    setEnviando(false);
    setEligiendo(false);
  };

  return (
    <article className={`comanda rounded-tarjeta bg-superficie p-4 ${p.status === "PENDING" ? "nueva" : ""}`} aria-label={`Pedido ${p.code}`}>
      <button type="button" onClick={onAbrir} className="block w-full text-left">
        <div className="flex items-start gap-2">
          <span className="titulo text-[1.75rem] !leading-none">{p.code}</span>
          <Demora pedido={p} ahora={ahora} alertaMin={alertaMin} />
          <span className="ml-auto text-right text-sm text-tinta-suave">
            {hora(p.createdAt)}
            <span className="block">hace {minutosDesde(p.createdAt, ahora)} min</span>
          </span>
        </div>
        <p className="mt-1 font-medium">
          {p.customerName}
          {p.source !== "WEB" && <span className="ml-2 rounded-full bg-realce px-2 py-0.5 text-xs font-semibold">{ETIQUETA_ORIGEN[p.source]}</span>}
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-tinta-suave">
          {p.fulfillment === "DELIVERY" ? <Bike className="size-4" aria-hidden /> : <Store className="size-4" aria-hidden />}
          {p.fulfillment === "DELIVERY" ? `Delivery${p.address?.neighborhood ? ` · ${p.address.neighborhood}` : ""}` : "Retiro"}
        </p>
        {p.fulfillment === "DELIVERY" && p.address && (
          <p className="mt-0.5 flex items-start gap-1 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0 text-tinta-suave" aria-hidden />
            <span className="min-w-0 break-words">{lineaDireccion(p.address)}</span>
          </p>
        )}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
          {p.paymentMethod === "CASH" ? <Banknote className="size-4 text-tinta-suave" aria-hidden /> : <Landmark className="size-4 text-tinta-suave" aria-hidden />}
          {textoPago(p)}
          {p.paidAt && <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">Cobrado</span>}
          <span className="ml-auto text-base font-semibold tabular-nums">{formatearPesos(p.totalCents)}</span>
        </p>
        <ul className="mt-2 border-t border-linea pt-2 text-[15px] leading-snug">
          {p.items.slice(0, MAX_EN_TARJETA).map((i) => (
            <li key={i.id} className="flex gap-2 py-0.5">
              <span className="shrink-0 font-bold tabular-nums">{textoCantidad(i.quantity, i.saleUnit)}</span>
              <span className="min-w-0">
                {i.name}
                {i.options.length > 0 && <span className="block text-sm text-tinta-suave">{i.options.map((o) => o.name).join(" · ")}</span>}
              </span>
            </li>
          ))}
          {p.items.length > MAX_EN_TARJETA && <li className="py-0.5 text-sm text-tinta-suave">y {p.items.length - MAX_EN_TARJETA} más: tocá para ver todo</li>}
        </ul>
        {notas.length > 0 && <p className="mt-2 rounded-tarjeta bg-amber-50 px-3 py-2 text-sm text-amber-950">{notas.join(" · ")}</p>}
        {p.estimatedMinutes && p.status !== "PENDING" && (
          <p className="mt-1 flex items-center gap-1 text-xs text-tinta-suave">
            <Clock className="size-3" aria-hidden /> {p.estimatedMinutes} min estimados
          </p>
        )}
      </button>

      {destino &&
        (eligiendo ? (
          <div className="mt-3">
            <p className="text-sm font-medium">¿En cuánto está listo?</p>
            <Minutos bloqueado={bloqueado || enviando} onElegir={ejecutar} />
            <button type="button" onClick={() => setEligiendo(false)} className="mt-2 h-11 w-full text-sm text-tinta-suave">
              Volver
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={bloqueado || enviando}
            onClick={() => (p.status === "PENDING" ? setEligiendo(true) : ejecutar())}
            className="mt-3 h-12 w-full rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-40"
          >
            {enviando ? "…" : ETIQUETA_ACCION[destino]}
          </button>
        ))}
      {negocio && !eligiendo && (
        <div className="mt-2 flex">
          <BotonWhatsapp pedido={p} negocio={negocio} />
        </div>
      )}
    </article>
  );
}

function DetallePedido({
  pedido: p,
  bloqueado,
  onCerrar,
  onAvanzar,
  onAccion,
  onImprimir,
  negocio,
}: {
  pedido: PedidoPanel;
  bloqueado: boolean;
  onCerrar: () => void;
  onAvanzar: (minutos?: number) => Promise<void>;
  onAccion: (llamada: () => Promise<{ order: PedidoPanel }>) => Promise<void>;
  onImprimir: () => void;
  negocio: NegocioPanel | null;
}) {
  const [cancelando, setCancelando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  // Avisos de WhatsApp ya abiertos para este pedido: vienen del detalle, no del polling.
  const [whatsapp, setWhatsapp] = useState<{ at: string; status: string }[]>([]);
  useEffect(() => {
    let vigente = true;
    llamarApi<{ order: { whatsapp: { at: string; status: string }[] } }>("GET", `/api/v1/admin/orders/${p.id}`)
      .then((r) => vigente && setWhatsapp(r.order.whatsapp))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [p.id]);
  const [motivo, setMotivo] = useState<MotivoCancelacion | "">("");
  const [nota, setNota] = useState("");
  const terminado = p.status === "DELIVERED" || p.status === "CANCELLED";

  useEffect(() => {
    const cerrarConEsc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrarConEsc);
    return () => window.removeEventListener("keydown", cerrarConEsc);
  }, [onCerrar]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="detalle-titulo" className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-lienzo p-5 shadow-xl">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <h2 id="detalle-titulo" className="titulo text-[2.1rem]">
              {p.code}
            </h2>
            <p className={`font-medium ${p.status === "CANCELLED" ? "text-red-700" : ""}`}>{ETIQUETA_ESTADO[p.status]}</p>
            {p.source !== "WEB" && <p className="text-sm text-tinta-suave">Cargado por el local: {ETIQUETA_ORIGEN[p.source]}</p>}
          </div>
          <button type="button" onClick={onImprimir} className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 text-sm font-medium">
            <Printer className="size-4" aria-hidden />
            Imprimir
          </button>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="grid size-11 place-items-center rounded-full hover:bg-realce">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <section className="mt-4 rounded-tarjeta border border-linea bg-superficie p-4 text-sm">
          {negocio && (
            <div className="float-right">
              <BotonWhatsapp pedido={p} negocio={negocio} onAbierto={(at) => setWhatsapp((w) => [...w, { at, status: p.status }])} />
            </div>
          )}
          <p className="font-semibold">{p.customerName ?? "Datos anonimizados"}</p>
          {p.customerPhone && (
            <a href={`tel:${p.customerPhone}`} className="text-tinta underline">
              {p.customerPhone}
            </a>
          )}
          {p.fulfillment === "DELIVERY" && p.address ? (
            <>
              <p className="mt-2">
                <span className="block font-medium">{p.address.neighborhood}</span>
                {lineaDireccion(p.address)}
                {p.address.reference && <span className="block text-tinta-suave">{p.address.reference}</span>}
              </p>
              <div className="clear-both flex flex-wrap gap-2 pt-3">
                {p.address.location && (
                  <a href={enlaceMapa(p.address.location)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 font-medium">
                    <MapPin className="size-4" aria-hidden />
                    Ver en el mapa
                  </a>
                )}
                <a
                  href={enlaceCompartirWhatsApp(mensajeParaRepartidor({ ...p, address: p.address }))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 font-medium"
                >
                  <Bike className="size-4" aria-hidden />
                  Mandar al delivery
                </a>
              </div>
            </>
          ) : (
            <p className="mt-2 text-tinta-suave">Retira en el local</p>
          )}
        </section>

        <section className="mt-3 rounded-tarjeta border border-linea bg-superficie p-4 text-sm">
          <ul className="divide-y divide-linea">
            {p.items.map((i) => (
              <li key={i.id} className="flex gap-3 py-2">
                <span className="shrink-0 font-bold tabular-nums">{textoCantidad(i.quantity, i.saleUnit)}</span>
                <span className="flex-1">
                  {i.name}
                  {i.options.length > 0 && <span className="block text-tinta-suave">{i.options.map((o) => o.name).join(" · ")}</span>}
                  {i.note && <span className="mt-1 block rounded-lg bg-amber-50 px-2 py-1 text-amber-950">{i.note}</span>}
                </span>
                <span className="tabular-nums">{formatearPesos(i.lineTotalCents)}</span>
              </li>
            ))}
          </ul>
          {p.note && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-950">{p.note}</p>}
          <dl className="mt-2 space-y-1 border-t border-linea pt-2">
            {p.discountCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-tinta-suave">Cupón {p.couponCode}</dt>
                <dd className="tabular-nums">−{formatearPesos(p.discountCents)}</dd>
              </div>
            )}
            {p.deliveryFeeCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-tinta-suave">Envío</dt>
                <dd className="tabular-nums">{formatearPesos(p.deliveryFeeCents)}</dd>
              </div>
            )}
            <div className="flex justify-between text-base font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatearPesos(p.totalCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-tinta-suave">Pago</dt>
              <dd>
                {textoPago(p)}
              </dd>
            </div>
          </dl>
          {p.status !== "CANCELLED" && (
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={!!p.paidAt}
                disabled={bloqueado}
                onChange={() => onAccion(() => llamarApi("POST", `/api/v1/admin/orders/${p.id}/paid`, { paid: !p.paidAt })).catch(() => {})}
                className="size-5 accent-emerald-700"
              />
              Cobrado{p.paidAt ? ` (${hora(p.paidAt)})` : ""}
            </label>
          )}
        </section>

        <section className="mt-3 text-sm">
          <h3 className="font-semibold">Historial</h3>
          <ol className="mt-1 space-y-1 text-tinta-suave">
            {p.history.map((h, i) => (
              <li key={i}>
                {hora(h.at)} · {ETIQUETA_ESTADO[h.to]}
                {h.reason && h.to === "CANCELLED" ? ` (${MOTIVOS_CANCELACION[h.reason as MotivoCancelacion] ?? h.reason})` : h.reason ? ` (${h.reason})` : ""}
              </li>
            ))}
          </ol>
          {p.cancelNote && <p className="mt-1">Nota: {p.cancelNote}</p>}
          {whatsapp.length > 0 && (
            <ul className="mt-1 space-y-1 text-tinta-suave">
              {whatsapp.map((w) => (
                <li key={w.at}>
                  {hora(w.at)} · Se abrió WhatsApp{w.status ? ` (${ETIQUETA_ESTADO[w.status as EstadoPedido]?.toLowerCase() ?? w.status})` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>

        {!terminado && (
          <div className="mt-auto flex flex-col gap-2 pt-5">
            {p.status === "PENDING" && !cancelando && (
              <div className="mb-1">
                <p className="font-semibold">Confirmar: ¿en cuánto está listo?</p>
                <Minutos
                  bloqueado={bloqueado || confirmando}
                  onElegir={async (m) => {
                    setConfirmando(true);
                    await onAvanzar(m);
                    setConfirmando(false);
                  }}
                />
              </div>
            )}
            {p.status !== "PENDING" && siguienteEstado(p.status, p.fulfillment) && (
              <button type="button" disabled={bloqueado} onClick={() => onAvanzar()} className="h-12 rounded-full bg-acento font-semibold text-sobre-acento disabled:opacity-40">
                {ETIQUETA_ACCION[siguienteEstado(p.status, p.fulfillment)!]}
              </button>
            )}
            {cancelando ? (
              <form
                method="post"
                className="flex flex-col gap-2 rounded-tarjeta border border-red-200 bg-superficie p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!motivo) return;
                  onAccion(() => llamarApi("POST", `/api/v1/admin/orders/${p.id}/cancel`, { expectedStatus: p.status, reason: motivo, note: nota || null }))
                    .then(() => setCancelando(false))
                    .catch(() => {});
                }}
              >
                <label className="text-sm font-medium" htmlFor="motivo">
                  Motivo
                </label>
                <select id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoCancelacion)} required className="h-11 rounded-tarjeta border border-linea bg-superficie px-3">
                  <option value="">Elegí un motivo</option>
                  {Object.entries(MOTIVOS_CANCELACION).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
                <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Nota (opcional)" aria-label="Nota de la cancelación" className="h-11 rounded-tarjeta border border-linea bg-superficie px-3" />
                <div className="flex gap-2">
                  <button type="submit" disabled={!motivo || bloqueado} className="h-11 flex-1 rounded-full bg-red-600 font-semibold text-white disabled:opacity-40">
                    Cancelar pedido
                  </button>
                  <button type="button" onClick={() => setCancelando(false)} className="h-11 rounded-full border border-linea px-4">
                    Volver
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" disabled={bloqueado} onClick={() => setCancelando(true)} className="h-12 rounded-full border border-red-200 font-medium text-red-700 disabled:opacity-40">
                {p.status === "PENDING" ? "Rechazar" : "Cancelar"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
