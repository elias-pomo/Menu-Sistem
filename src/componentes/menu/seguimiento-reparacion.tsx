"use client";

import { Check, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { EstiloMenu } from "@/modulos/menu/estilos";
import type { SeguimientoReparacion as Datos } from "@/modulos/reparaciones";
import { nombreEquipo } from "@/modulos/reparaciones/equipos";
import { EQUIPO, estaActiva, ETIQUETA_REPARACION, PASOS_REPARACION } from "@/modulos/reparaciones/estados";
import { MarcoMenu } from "./marco";
import { PresupuestoCliente } from "./presupuesto-cliente";

/** Una reparación lleva horas o días: alcanza con mirar cada minuto y al volver a la pestaña. */
const INTERVALO_MS = 60_000;

export function SeguimientoReparacion({ slug, token, inicial, color, estilo }: { slug: string; token: string; inicial: Datos; color: string; estilo: EstiloMenu }) {
  const [r, setReparacion] = useState(inicial);
  const activa = estaActiva(r.status);

  useEffect(() => {
    if (!activa) return;
    let vigente = true;
    async function actualizar() {
      if (document.visibilityState !== "visible") return;
      try {
        const respuesta = await fetch(`/api/v1/public/${slug}/repairs/${token}`, { cache: "no-store" });
        if (respuesta.ok && vigente) setReparacion((await respuesta.json()).repair);
      } catch {
        // Sin conexión: se reintenta en el próximo ciclo.
      }
    }
    const intervalo = window.setInterval(actualizar, INTERVALO_MS);
    document.addEventListener("visibilitychange", actualizar);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", actualizar);
    };
  }, [slug, token, activa]);

  const actual = PASOS_REPARACION.indexOf(r.status);
  const whatsapp = r.negocio.whatsappE164?.replace(/\D/g, "");
  const equipo = nombreEquipo(r);

  return (
    <MarcoMenu estilo={estilo} color={color}>
      <main className="mx-auto max-w-xl px-5 pb-12 pt-[max(2rem,env(safe-area-inset-top))]">
        <p className="titulo text-[1.35rem] text-tinta-suave">{r.negocio.name}</p>

        <h1 key={r.status} role="status" className={`titulo mt-4 text-[2rem] motion-safe:animate-[entrar-suave_420ms_var(--ease-salida)] ${r.status === "CANCELLED" ? "text-red-700 oscuro:text-red-400" : ""}`}>
          {r.mensaje}
        </h1>

        <section className="mt-6 flex items-center justify-between gap-4 rounded-tarjeta border border-linea bg-superficie px-5 py-4">
          <div className="min-w-0">
            <p className="text-[15px] text-tinta-suave">{EQUIPO[r.deviceType]}</p>
            <p className="text-[17px] font-semibold">{equipo}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[15px] text-tinta-suave">Código</p>
            <p className="titulo text-[1.75rem] tracking-[0.06em]" aria-label={`Código ${r.code.split("").join(" ")}`}>
              {r.code}
            </p>
          </div>
        </section>
        {r.status === "REQUESTED" && <p className="mt-3 text-[15px] text-tinta-suave">Guardá este link para ver cómo va. Al entregar el equipo, decí el código.</p>}

        <PresupuestoCliente key={r.quote?.quotedAt} slug={slug} token={token} reparacion={r} onCambio={setReparacion} />

        {r.status !== "CANCELLED" && (
          <ol className="mt-8 flex flex-col" aria-label="Estado de la reparación">
            {PASOS_REPARACION.map((paso, i) => {
              const hecho = i < actual || r.status === "DELIVERED";
              const enCurso = i === actual && !hecho;
              const ultimo = i === PASOS_REPARACION.length - 1;
              return (
                <li key={paso} aria-current={enCurso ? "step" : undefined} className="relative flex items-center gap-4 pb-5 last:pb-0">
                  {!ultimo && <span aria-hidden className={`absolute left-[0.9375rem] top-8 h-[calc(100%-2rem)] w-0.5 ${hecho ? "bg-acento" : "bg-linea"}`} />}
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${hecho ? "bg-acento text-sobre-acento" : enCurso ? "border-[3px] border-acento bg-superficie text-tinta" : "border border-linea bg-superficie text-tinta-suave"}`}>
                    {hecho ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
                  </span>
                  <span className={`text-[16px] ${enCurso ? "font-semibold" : hecho ? "" : "text-tinta-suave"}`}>{ETIQUETA_REPARACION[paso]}</span>
                </li>
              );
            })}
          </ol>
        )}

        {!r.quote && <section className="mt-8 rounded-tarjeta border border-linea bg-superficie p-5">
          <h2 className="titulo text-[1.35rem]">{r.quoteStatus === "APPROVED" ? "Presupuesto aceptado" : r.quoteStatus === "REJECTED" || !activa ? "Detalle" : "Presupuesto estimado"}</h2>
          <dl className="mt-3 text-[16px]">
            {r.items.map((i, n) => (
              <Renglon key={n} nombre={i.name} valor={formatearPesos(i.priceCents)} />
            ))}
            {r.items.length === 0 && <Renglon nombre="Revisión del equipo" valor={r.diagnosisFeeCents ? formatearPesos(r.diagnosisFeeCents) : "A confirmar"} />}
            {r.intake === "HOME_PICKUP" && <Renglon nombre="Retiro a domicilio" valor={r.pickupFeeCents ? formatearPesos(r.pickupFeeCents) : "Sin cargo"} />}
            {r.items.length > 0 && (
              <div className="flex justify-between gap-4 pt-3 text-[18px] font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatearPesos(r.totalCents)}</dd>
              </div>
            )}
          </dl>
          {activa && r.quoteStatus !== "REJECTED" && (
            <p className="mt-3 text-[14px] text-tinta-suave">
              {r.items.length
                ? "Si al revisarlo hace falta otro arreglo, el local te consulta antes."
                : `El local te pasa el precio acá antes de reparar.${r.diagnosisFeeCents ? " Si hacés el arreglo, el diagnóstico no se cobra." : ""}`}
            </p>
          )}
          {r.warrantyUntil ? (
            <p className="mt-3 text-[15px] font-medium">Garantía hasta el {r.warrantyUntil.split("-").reverse().join("/")}.</p>
          ) : (
            activa && r.quoteStatus !== "REJECTED" && r.warrantyDays > 0 && <p className="mt-1 text-[14px] text-tinta-suave">Garantía: {r.warrantyDays} días desde la entrega.</p>
          )}
        </section>}

        {r.intake === "DROP_OFF" && r.negocio.address && activa && (
          <p className="mt-4 text-[15px]">
            <span className="font-semibold">Dónde llevarlo:</span> {r.negocio.address}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola, les escribo por la reparación ${r.code} (${equipo}).`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="presionable flex h-12 items-center justify-center gap-2 rounded-full border border-linea bg-superficie font-medium"
            >
              <MessageCircle className="size-[1.1rem]" aria-hidden />
              Escribirle al local
            </a>
          )}
          <Link href={`/${slug}`} className="presionable grid h-12 place-items-center rounded-full font-medium text-tinta-suave hover:text-tinta">
            Volver al catálogo
          </Link>
        </div>
      </main>
    </MarcoMenu>
  );
}

function Renglon({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-linea py-2.5">
      <dt>{nombre}</dt>
      <dd className="shrink-0 tabular-nums">{valor}</dd>
    </div>
  );
}
