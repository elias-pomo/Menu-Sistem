"use client";

import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { comandaEscPos, type Papel, type PedidoParaTicket } from "@/modulos/impresion/escpos";
import type { PedidoPanel } from "@/modulos/pedidos";
import { llamarApi } from "./api";
import { admiteDirecta, elegirImpresora, enviarAImpresora, guardarConfig, hayImpresoraElegida, marcarImpresos, useConfigImpresora, type ConfigImpresora } from "./impresora";
import { TicketPedido } from "./ticket-pedido";

const PRUEBA: PedidoParaTicket = {
  code: "HOLA",
  source: "COUNTER",
  createdAt: "2026-01-01T15:00:00.000Z",
  fulfillment: "PICKUP",
  items: [{ id: "1", name: "Comanda de prueba", quantity: 1, saleUnit: "UNIT", note: null, lineTotalCents: 0, options: [{ name: "Si leés esto, la impresora anda", kind: "CHOICE" }] }],
  note: null,
  discountCents: 0,
  couponCode: null,
  deliveryFeeCents: 0,
  totalCents: 0,
  paymentMethod: "CASH",
  cashChangeForCents: null,
  paidAt: null,
  customerName: "Prueba",
  customerPhone: null,
  address: null,
};

const TARJETA = "rounded-tarjeta border border-linea bg-superficie p-4 sm:p-5";

function Opcion({ marcada, onElegir, titulo, detalle, nombre, deshabilitada = false }: { marcada: boolean; onElegir: () => void; titulo: string; detalle?: string; nombre: string; deshabilitada?: boolean }) {
  return (
    <label className={`flex min-h-12 items-start gap-3 rounded-tarjeta border p-3 ${marcada ? "border-acento bg-realce" : "border-linea"} ${deshabilitada ? "cursor-not-allowed" : "cursor-pointer"}`}>
      <input type="radio" name={nombre} checked={marcada} disabled={deshabilitada} onChange={onElegir} className="mt-0.5 size-5 shrink-0 accent-emerald-700" />
      <span>
        <span className="font-medium">{titulo}</span>
        {detalle && <span className="block text-sm text-tinta-suave">{detalle}</span>}
      </span>
    </label>
  );
}

/** Impresora de comandas de este dispositivo: cómo se conecta, el papel y si imprime sola al confirmar. */
export function AjustesImpresora({ local }: { local: string }) {
  const hidratado = useHidratado();
  const guardada = useConfigImpresora();
  const directaPosible = hidratado && admiteDirecta();
  const config: ConfigImpresora = guardada ?? { modo: directaPosible ? "directa" : "sistema", papel: 80, alConfirmar: false };
  const directa = config.modo === "directa";
  const [elegida, setElegida] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    hayImpresoraElegida().then(setElegida, () => {});
  }, []);

  const cambiar = (cambios: Partial<ConfigImpresora>) => guardarConfig({ ...config, ...cambios });
  const lista = !directa || elegida;

  async function hacer(tarea: () => Promise<string | null>) {
    setMensaje(null);
    setOcupado(true);
    try {
      const texto = await tarea();
      if (texto) setMensaje({ tipo: "ok", texto });
    } catch (e) {
      setMensaje({ tipo: "error", texto: e instanceof Error ? e.message : "Ocurrió un error." });
    } finally {
      setOcupado(false);
    }
  }

  const conectar = () =>
    hacer(async () => {
      if (!(await elegirImpresora())) return null;
      setElegida(true);
      cambiar({ modo: "directa" });
      return "Impresora elegida. Tocá Imprimir prueba para confirmar que anda.";
    });

  const probar = () =>
    hacer(async () => {
      if (!directa) {
        window.print();
        return null;
      }
      await enviarAImpresora(comandaEscPos({ ...PRUEBA, createdAt: new Date().toISOString() }, local, config.papel));
      return "Mandamos la prueba a la impresora.";
    });

  const alternar = () =>
    hacer(async () => {
      if (!config.alConfirmar) {
        // Lo que ya estaba confirmado no se imprime de golpe al activarla.
        const { orders } = await llamarApi<{ orders: PedidoPanel[] }>("GET", "/api/v1/admin/orders");
        marcarImpresos(orders.filter((o) => o.status !== "PENDING").map((o) => o.id));
      }
      cambiar({ alConfirmar: !config.alConfirmar });
      return config.alConfirmar ? "Ya no imprime sola." : "Listo: desde ahora, cada pedido confirmado se imprime en este dispositivo.";
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-tinta-suave">Esta configuración vale solo para este celular o esta compu. Activala en uno solo, para que no salga la misma comanda dos veces.</p>

      <fieldset className={TARJETA} disabled={!hidratado}>
        <legend className="sr-only">Cómo se conecta</legend>
        <h2 className="titulo text-[1.25rem]">Cómo se conecta</h2>
        <div className="mt-3 flex flex-col gap-2">
          <Opcion
            nombre="modo"
            marcada={directa}
            deshabilitada={!directaPosible}
            onElegir={() => cambiar({ modo: "directa" })}
            titulo="Directo por Bluetooth"
            detalle={directaPosible || !hidratado ? "Imprime sin preguntar nada. Para impresoras de comandas (ESC/POS)." : "No disponible acá. Funciona en Chrome actualizado, en un celular Android o en la compu. En iPhone no se puede."}
          />
          <Opcion nombre="modo" marcada={!directa} onElegir={() => cambiar({ modo: "sistema" })} titulo="Con la ventana de impresión" detalle="Usa las impresoras instaladas en el dispositivo. Pide confirmar cada vez." />
        </div>
        {directa && directaPosible && (
          <div className="mt-4 border-t border-linea pt-4">
            <ol className="list-decimal space-y-1 pl-5 text-[15px]">
              <li>Prendé la impresora y vinculala desde los ajustes de Bluetooth del dispositivo.</li>
              <li>Tocá el botón y elegila de la lista.</li>
            </ol>
            <button type="button" onClick={conectar} disabled={ocupado} className={`mt-3 h-12 rounded-full px-5 font-semibold disabled:opacity-50 ${elegida ? "border border-linea" : "bg-acento text-sobre-acento"}`}>
              {elegida ? "Cambiar impresora" : "Elegir impresora"}
            </button>
          </div>
        )}
      </fieldset>

      {directa && (
        <fieldset className={TARJETA} disabled={!hidratado}>
          <legend className="sr-only">Ancho del papel</legend>
          <h2 className="titulo text-[1.25rem]">Ancho del papel</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {([80, 58] as Papel[]).map((papel) => (
              <Opcion key={papel} nombre="papel" marcada={config.papel === papel} onElegir={() => cambiar({ papel })} titulo={`${papel} mm`} />
            ))}
          </div>
        </fieldset>
      )}

      <section className={TARJETA}>
        <h2 className="titulo text-[1.25rem]">Al confirmar un pedido</h2>
        <label className="mt-3 flex min-h-12 cursor-pointer items-start gap-3">
          <input type="checkbox" checked={config.alConfirmar} disabled={!hidratado || ocupado || (!lista && !config.alConfirmar)} onChange={alternar} className="mt-0.5 size-6 shrink-0 accent-emerald-700" />
          <span>
            <span className="font-medium">Imprimir la comanda automáticamente</span>
            <span className="block text-sm text-tinta-suave">
              {lista ? "También los que cargás vos y los que confirma otra persona. El panel tiene que estar abierto en Pedidos." : "Primero elegí la impresora."}
            </span>
          </span>
        </label>
      </section>

      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} className={`rounded-tarjeta px-4 py-3 text-sm ${mensaje.tipo === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
          {mensaje.texto}
        </p>
      )}
      <button type="button" onClick={probar} disabled={!hidratado || ocupado || !lista} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-linea bg-superficie px-5 font-semibold disabled:opacity-50 sm:self-start">
        <Printer className="size-5" aria-hidden />
        {ocupado ? "Un momento…" : "Imprimir prueba"}
      </button>
      {!directa && <TicketPedido pedido={PRUEBA} local={local} />}
    </div>
  );
}
