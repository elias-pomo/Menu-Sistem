"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { comandaEscPos } from "@/modulos/impresion/escpos";
import { porImprimir } from "@/modulos/impresion/pendientes";
import type { PedidoPanel } from "@/modulos/pedidos";
import { desmarcarImpreso, enviarAImpresora, leerImpresos, marcarImpresos, useConfigImpresora } from "./impresora";

/** Si el navegador no avisa que terminó de imprimir, sigue con la próxima. */
const ESPERA_VENTANA_MS = 60_000;

/**
 * Imprime comandas: a pedido, y sola cuando un pedido queda confirmado (desde este dispositivo, desde
 * otro o cargado a mano). Lo ya impreso se recuerda en el dispositivo: recargar no lo repite.
 */
export function useImpresion(pedidos: readonly PedidoPanel[], local: string) {
  const config = useConfigImpresora();
  /** La comanda que toma la ventana de impresión del sistema. */
  const [ticket, setTicket] = useState<PedidoPanel | null>(null);
  const [fallidos, setFallidos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const ocupada = useRef(false);

  const conVentana = useCallback((pedido: PedidoPanel) => {
    // flushSync: el ticket tiene que estar en la página cuando se abre la ventana.
    flushSync(() => setTicket(pedido));
    return new Promise<void>((listo) => {
      const terminar = () => {
        window.clearTimeout(limite);
        window.removeEventListener("afterprint", terminar);
        setTicket(null);
        listo();
      };
      const limite = window.setTimeout(terminar, ESPERA_VENTANA_MS);
      window.addEventListener("afterprint", terminar);
      window.print();
    });
  }, []);

  /** Botón "Imprimir" y reintentos. */
  const imprimir = useCallback(
    async (pedido: PedidoPanel) => {
      setError("");
      try {
        if (config?.modo === "directa") await enviarAImpresora(comandaEscPos(pedido, local, config.papel));
        else await conVentana(pedido);
        marcarImpresos([pedido.id]);
        setFallidos((f) => f.filter((id) => id !== pedido.id));
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo imprimir.");
        setFallidos((f) => [...new Set([...f, pedido.id])]);
      }
    },
    [config, local, conVentana],
  );

  useEffect(() => {
    if (!config?.alConfirmar || !local || ocupada.current) return;
    const siguientes = porImprimir(pedidos, new Set([...leerImpresos(), ...fallidos]));
    if (!siguientes.length) return;
    ocupada.current = true;
    // Fuera del efecto: la ventana de impresión frena la página.
    window.setTimeout(async () => {
      try {
        for (const p of siguientes) {
          if (leerImpresos().has(p.id)) continue; // otra pestaña se adelantó
          marcarImpresos([p.id]);
          try {
            if (config.modo === "directa") await enviarAImpresora(comandaEscPos(p, local, config.papel));
            else await conVentana(p);
          } catch (e) {
            // Sin marca: si se recarga el panel, lo vuelve a intentar.
            desmarcarImpreso(p.id);
            setError(e instanceof Error ? e.message : "No se pudo imprimir.");
            setFallidos((f) => [...new Set([...f, p.id])]);
          }
        }
      } finally {
        ocupada.current = false;
      }
    }, 0);
  }, [pedidos, config, local, fallidos, conVentana]);

  return {
    automatica: !!config?.alConfirmar,
    imprimir,
    ticket,
    error,
    fallidos: pedidos.filter((p) => fallidos.includes(p.id)),
    descartar: () => {
      marcarImpresos(fallidos);
      setFallidos([]);
      setError("");
    },
  };
}
