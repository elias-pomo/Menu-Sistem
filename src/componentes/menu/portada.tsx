"use client";
/* eslint-disable @next/next/no-img-element -- fotos ya livianas y recortadas; el optimizador no suma nada acá */

import { Bike, ChevronDown, MapPin, ShoppingBag, Store } from "lucide-react";
import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { NegocioPublico } from "@/modulos/menu/tipos";
import { textoEnvio } from "@/modulos/pedidos/envio";
import { EstadoApertura } from "./estado-apertura";
import { LogoCartel, type Portada } from "./logo-cartel";

const pct = (parte: number, total: number) => `${Math.round((parte / total) * 1e5) / 1e3}%`;

/** Locales cuyo menú ya se abrió en esta visita: al volver del carrito no se pasa otra vez por la portada. */
const yaEntro = new Set<string>();

/**
 * Portada a pantalla completa: el logo atrás, los dos platos que caen sobre la bandeja y la invitación a pedir.
 * Queda pegada al fondo y el menú (`HojaMenu`) sube y la tapa. Los movimientos son CSS (globals.css, Portada).
 */
export function HeroPortada({ negocio, portada }: { negocio: NegocioPublico; portada: Portada }) {
  const { escena } = portada;
  const [fondo, ...platos] = escena;
  const dato = "inline-flex h-9 items-center gap-2 rounded-full border border-linea bg-superficie/70 px-3.5";
  return (
    <header className="hero-plancha portada">
      <h1 className="portada-logo">
        <span className="sr-only">{negocio.name}</span>
        <LogoCartel portada={portada} />
      </h1>
      <div aria-hidden className="portada-escena" style={{ aspectRatio: `${fondo.w} / ${fondo.h}` }}>
        <img src={fondo.foto} alt="" className="portada-bandeja" />
        {platos.map((p, i) => (
          <img
            key={p.foto}
            src={p.foto}
            alt=""
            className="plato"
            style={{ "--i": i, left: pct(p.x, fondo.w), top: pct(p.y, fondo.h), width: pct(p.w, fondo.w), height: pct(p.h, fondo.h) } as CSSProperties}
          />
        ))}
        {[0, 1].map((i) => (
          <span key={i} className="humo" style={{ "--i": i } as CSSProperties} />
        ))}
      </div>
      <div className="portada-textos">
        <p className="text-[clamp(1.125rem,2.9svh,1.5rem)] leading-tight text-tinta">
          {negocio.deliveryEnabled ? "Hecho en el momento y te lo llevamos caliente." : "Hecho en el momento: pedí y pasá a buscarlo."}
        </p>
        <ul className="flex max-w-full flex-wrap justify-center gap-2 text-[14px] text-tinta">
          <li className={dato}>
            <EstadoApertura negocio={negocio} />
          </li>
          <li className={dato}>
            {negocio.deliveryEnabled ? <Bike className="size-4 text-tinta-suave" aria-hidden /> : <Store className="size-4 text-tinta-suave" aria-hidden />}
            {negocio.deliveryEnabled ? textoEnvio(negocio) : "Retiro en el local"}
          </li>
          {negocio.minOrderCents > 0 && (
            <li className={dato}>
              <ShoppingBag className="size-4 text-tinta-suave" aria-hidden />
              Mínimo {formatearPesos(negocio.minOrderCents)}
            </li>
          )}
          {negocio.address && (
            <li className={`${dato} h-auto! min-h-9 min-w-0 max-w-full`}>
              <MapPin className="size-4 shrink-0 text-tinta-suave" aria-hidden />
              <span className="line-clamp-2 min-w-0 text-balance py-1 text-left leading-tight">{negocio.address}</span>
            </li>
          )}
        </ul>
        <a href="#menu" onClick={irAlMenu} className="portada-boton presionable">
          Hacé tu pedido
          <ChevronDown className="size-5" aria-hidden />
        </a>
        <p className="text-[14px] text-tinta-suave">o deslizá hacia abajo</p>
      </div>
    </header>
  );
}

const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function irAlMenu(evento: MouseEvent) {
  const menu = document.getElementById("menu");
  if (!menu) return;
  evento.preventDefault();
  window.scrollTo({ top: menu.offsetTop, behavior: quieto() ? "auto" : "smooth" });
  menu.focus({ preventScroll: true });
}

/** El menú como una hoja que sube y tapa la portada. Un gesto a medias se completa solo, hacia donde iba. */
export function HojaMenu({ slug, children }: { slug: string; children: ReactNode }) {
  const hoja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = hoja.current;
    if (!el) return;
    if (yaEntro.has(slug) && window.scrollY < 4) requestAnimationFrame(() => window.scrollTo({ top: el.offsetTop, behavior: "instant" }));
    let antes = window.scrollY;
    let baja = true;
    let tocando = false;
    let espera = 0;
    const completar = () => {
      const y = window.scrollY;
      const tope = el.offsetTop;
      if (y >= tope - 2) yaEntro.add(slug);
      if (tocando || quieto() || y <= 2 || y >= tope - 2) return;
      window.scrollTo({ top: baja ? tope : 0, behavior: "smooth" });
    };
    const alMover = () => {
      const y = window.scrollY;
      if (y !== antes) baja = y > antes;
      antes = y;
      window.clearTimeout(espera);
      espera = window.setTimeout(completar, 90);
    };
    const toca = () => {
      tocando = true;
    };
    const suelta = (e: TouchEvent) => {
      tocando = e.touches.length > 0;
      window.clearTimeout(espera);
      espera = window.setTimeout(completar, 90);
    };
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("touchstart", toca, { passive: true });
    window.addEventListener("touchend", suelta, { passive: true });
    window.addEventListener("touchcancel", suelta, { passive: true });
    return () => {
      window.clearTimeout(espera);
      window.removeEventListener("scroll", alMover);
      window.removeEventListener("touchstart", toca);
      window.removeEventListener("touchend", suelta);
      window.removeEventListener("touchcancel", suelta);
    };
  }, [slug]);
  return (
    <div ref={hoja} id="menu" tabIndex={-1} className="hoja-menu">
      <div aria-hidden className="hoja-fondo" />
      {children}
    </div>
  );
}
