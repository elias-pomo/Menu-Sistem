"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReparacionPanel } from "@/modulos/reparaciones";
import type { ItemPresupuesto } from "@/modulos/reparaciones/estados";
import { sonarPedidoNuevo } from "./alerta-sonido";

/** Reparaciones del panel con consulta periódica, igual que los pedidos pero sin tanto apuro. */
const INTERVALO_MS = 10_000;

type Respuesta = { cursor: string; repairs: ReparacionPanel[]; pedidosPendientes: number; pedidosPorEmpezar: number; negocio: { slug: string; name: string; address: string | null }; trabajos: ItemPresupuesto[] };

/** Una respuesta vieja que llega tarde nunca pisa un cambio más nuevo. */
function combinar(anterior: Map<string, ReparacionPanel>, nuevas: ReparacionPanel[]) {
  const mapa = new Map(anterior);
  for (const r of nuevas) {
    const actual = mapa.get(r.id);
    if (!actual || r.updatedAt >= actual.updatedAt) mapa.set(r.id, r);
  }
  return mapa;
}

export function useTaller() {
  const [reparaciones, setReparaciones] = useState<Map<string, ReparacionPanel>>(new Map());
  const [negocio, setNegocio] = useState<Respuesta["negocio"] | null>(null);
  const [trabajos, setTrabajos] = useState<ItemPresupuesto[]>([]);
  const [pedidos, setPedidos] = useState({ pendientes: 0, porEmpezar: 0 });
  const [cargado, setCargado] = useState(false);
  const [sinConexion, setSinConexion] = useState(false);
  const cursor = useRef<string | null>(null);
  const vistas = useRef(new Set<string>());
  const pedidosAntes = useRef(0);

  const consultar = useCallback(async () => {
    try {
      const primera = cursor.current === null;
      const r = await fetch(primera ? "/api/v1/admin/repairs" : `/api/v1/admin/repairs?since=${encodeURIComponent(cursor.current!)}`, { cache: "no-store" });
      if (r.status === 401) {
        window.location.assign("/admin/ingresar"); // eslint-disable-line @next/next/no-location-assign-relative-destination -- recarga completa a propósito
        return;
      }
      if (!r.ok) throw new Error(String(r.status));
      const datos = (await r.json()) as Respuesta;
      cursor.current = datos.cursor;
      const nuevas = datos.repairs.some((x) => x.status === "REQUESTED" && !vistas.current.has(x.id));
      datos.repairs.forEach((x) => vistas.current.add(x.id));
      if (!primera && (nuevas || datos.pedidosPorEmpezar > pedidosAntes.current)) sonarPedidoNuevo();
      pedidosAntes.current = datos.pedidosPorEmpezar;
      setReparaciones((a) => combinar(a, datos.repairs));
      setPedidos({ pendientes: datos.pedidosPendientes, porEmpezar: datos.pedidosPorEmpezar });
      setNegocio(datos.negocio);
      setTrabajos(datos.trabajos);
      setCargado(true);
      setSinConexion(false);
    } catch {
      setSinConexion(true);
    }
  }, []);

  const actualizar = useCallback((r: ReparacionPanel) => setReparaciones((a) => combinar(a, [r])), []);

  useEffect(() => {
    let temporizador: number;
    let activo = true;
    const ciclo = async () => {
      await consultar();
      if (activo) temporizador = window.setTimeout(ciclo, INTERVALO_MS);
    };
    ciclo();
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(temporizador);
      ciclo();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      activo = false;
      window.clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [consultar]);

  return { reparaciones: [...reparaciones.values()], negocio, trabajos, pedidos, cargado, sinConexion, actualizar, consultar };
}
