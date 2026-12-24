"use client";

import { useEffect } from "react";
import { QUIERO_PROBAR } from "@/componentes/landing/contacto";

const ID = process.env.NEXT_PUBLIC_GA_ID;
const HOST = "pedidos.ecovexapp.com";

type Ventana = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean>;

function gtag(...args: unknown[]) {
  void args;
  // Google espera el objeto `arguments`, no un array.
  // eslint-disable-next-line prefer-rest-params
  (window as unknown as Ventana).dataLayer!.push(arguments);
}

/**
 * Google Analytics, solo en las páginas que venden Ecovex Pedidos (landing, rubros y manual). En los menús y en
 * el panel no se carga, y si alguien pasa ahí desde la landing se apaga: esas direcciones tienen datos de clientes.
 */
export function Medicion({ ruta }: { ruta: string }) {
  useEffect(() => {
    if (!ID || location.hostname !== HOST) return;
    const ventana = window as unknown as Ventana;
    ventana[`ga-disable-${ID}`] = false;
    if (!ventana.dataLayer) {
      ventana.dataLayer = [];
      gtag("js", new Date());
      gtag("config", ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
      document.head.append(script);
    }
    gtag("event", "page_view", { page_location: location.href, page_title: document.title });

    const alTocar = (e: MouseEvent) => {
      const enlace = (e.target as Element).closest?.("a");
      if (!enlace) return;
      if (enlace.href === QUIERO_PROBAR) gtag("event", "generate_lead", { method: "whatsapp", pagina: ruta });
      else if (enlace.dataset.demo) gtag("event", "ver_demo", { demo: enlace.dataset.demo, pagina: ruta });
    };
    document.addEventListener("click", alTocar);
    return () => {
      document.removeEventListener("click", alTocar);
      ventana[`ga-disable-${ID}`] = true;
    };
  }, [ruta]);
  return null;
}
