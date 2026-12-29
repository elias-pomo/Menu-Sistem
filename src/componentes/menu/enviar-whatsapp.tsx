"use client";

import { Check, MessageCircle } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { enlaceWhatsApp, mensajeParaLocal } from "@/modulos/whatsapp/mensajes";
import type { Seguimiento } from "@/modulos/pedidos";
import { contactoDe, leerUltimoPedido, tomarAbrirWhatsapp } from "./datos-cliente";

const sinCambios = () => () => {};

/**
 * Pedido por WhatsApp al local: abre el chat con el carrito, la dirección y el pago ya escritos. Recién
 * confirmado se abre solo; el botón queda para repetirlo o por si el navegador no lo dejó. El pedido ya
 * está en el panel: esto es una copia, y no se puede saber si el cliente tocó "enviar".
 */
export function EnviarWhatsapp({ pedido, slug, token }: { pedido: Seguimiento; slug: string; token: string }) {
  const [abierto, setAbierto] = useState(false);
  const guardado = useSyncExternalStore(sinCambios, leerUltimoPedido, () => null);
  const contacto = contactoDe(guardado, token);
  const numero = pedido.negocio.whatsappE164;
  // Desde otro dispositivo no están los datos de contacto: no se ofrece un mensaje a medias.
  const enlace =
    contacto && numero
      ? enlaceWhatsApp(numero, mensajeParaLocal({ ...pedido, alias: pedido.negocio.transferencia?.alias }, contacto, `${window.location.origin}/${slug}/pedido/${token}`))
      : null;

  useEffect(() => {
    if (!enlace || !tomarAbrirWhatsapp(token)) return;
    // En el celular se navega acá mismo: pasa a la app y al volver está el seguimiento. Una pestaña
    // nueva la bloquearían, porque el toque fue antes de guardar el pedido.
    if (window.matchMedia("(pointer: coarse)").matches) {
      window.location.assign(enlace);
    } else {
      const pestana = window.open(enlace, "_blank");
      if (!pestana) return;
      pestana.opener = null;
    }
    queueMicrotask(() => setAbierto(true));
  }, [enlace, token]);

  if (!enlace) return null;

  return (
    <section className="mt-4 rounded-[1.75rem] border border-linea bg-superficie p-6 text-center mantel:rounded-xl" aria-labelledby="enviar-whatsapp">
      <h2 id="enviar-whatsapp" className="titulo text-[1.5rem] nocturno:text-[1.75rem] mantel:italic">
        {abierto ? "¿Lo enviaste?" : "Mandáselo por WhatsApp"}
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-tinta-suave">
        {abierto
          ? "Si no llegaste a tocar enviar, abrilo de nuevo. El local ya tiene tu pedido igual."
          : "El local ya recibió tu pedido. Envialo también por WhatsApp: el mensaje ya está escrito con tu carrito, la entrega y el pago."}
      </p>
      <a
        href={enlace}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setAbierto(true)}
        className={`presionable mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-full text-[16px] font-semibold mantel:rounded-tarjeta ${
          abierto ? "border border-linea text-tinta" : "bg-[#0b7a43] text-white"
        }`}
      >
        {abierto ? <Check className="size-5" aria-hidden /> : <MessageCircle className="size-5" aria-hidden />}
        {abierto ? "Abrir WhatsApp de nuevo" : "Enviar pedido por WhatsApp"}
      </a>
    </section>
  );
}
