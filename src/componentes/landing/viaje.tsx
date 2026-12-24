"use client";

import { ArrowDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { QUIERO_PROBAR } from "./contacto";
import { Celular, Comanda, Globo, Mapa, Panel } from "./escenografia";

const ESCENAS = [
  {
    titulo: "Elige sin preguntarte nada.",
    texto: "Tu cliente abre el link y ve fotos, opciones y precios al día. El total se calcula solo, con el envío incluido.",
  },
  {
    titulo: "Suena y ya está todo escrito.",
    texto: "Qué quiere, cómo lo quiere, dónde vive y cómo paga. Vos confirmás los minutos y el pedido avanza con un toque.",
  },
  {
    titulo: "Sale con la dirección clara.",
    texto: "Barrio, calle y referencia, sin mensajes de ida y vuelta. El aviso de que está en camino ya viene redactado para mandarlo por WhatsApp.",
  },
  {
    titulo: "Llegó, y nadie llamó para preguntar.",
    texto: "Tu cliente siguió cada paso desde el celular. A vos te queda el pedido entregado, cobrado y sumado en las ventas del día.",
  },
];

/**
 * El viaje de un pedido: un escenario fijo que se transforma con el scroll. Sin JavaScript o con
 * animaciones reducidas, el CSS lo muestra como una lista de escenas quietas y completas.
 */
export function Viaje() {
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    let vigente = true;
    let parar: (() => void) | undefined;
    // three y gsap pesan: se bajan después de mostrar la portada.
    Promise.all([import("./coreografia"), import("./hamburguesa").then((m) => m.cargarCapas())])
      .then(([{ montarViaje }, capas]) => {
        if (vigente) parar = montarViaje(el, capas);
      })
      .catch((e) => console.error("No se pudo cargar la animación", e));
    return () => {
      vigente = false;
      parar?.();
    };
  }, []);

  return (
    <section ref={raiz} className="lp-viaje" id="inicio">
      <div className="lp-escenario">
        <Mapa />
        <Panel />
        <Celular />
        <Comanda />
        <canvas className="lp-canvas" data-v="canvas" aria-hidden />
        <Globo />
        <div className="lp-textos">
          <div className="lp-texto lp-portada" data-v="texto0">
            <h1>Tus pedidos entran solos.</h1>
            <p>Ecovex Pedidos es el menú online de tu negocio. El cliente elige desde el celular y a vos te llega listo para preparar.</p>
            <div className="lp-botones">
              <a href={QUIERO_PROBAR} target="_blank" rel="noopener" className="lp-cta">
                Probarlo un mes gratis
              </a>
              <a href="#precio" className="lp-cta lp-cta-suave">
                Ver el precio
              </a>
            </div>
            <p className="lp-bajar">
              <ArrowDown aria-hidden /> Bajá y seguí un pedido
            </p>
          </div>
          {ESCENAS.map((e, i) => (
            <div key={e.titulo} className="lp-texto" data-v={`texto${i + 1}`}>
              <h2>{e.titulo}</h2>
              <p>{e.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
