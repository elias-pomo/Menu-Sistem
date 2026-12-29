"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Movimientos que responden a un toque: la foto que crece hasta la hoja, el producto que salta al carrito
 * y el total que sube contando. Todo con `Element.animate` sobre copias sueltas: nada espera a que terminen,
 * y con animaciones reducidas no se hacen.
 */

const HOJA = "cubic-bezier(0.32, 0.72, 0, 1)";
const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** La foto de la tarjeta que se tocó, o su botón si no tiene. */
export function origenDe(boton: Element): DOMRect {
  return (boton.closest("li")?.querySelector("img") ?? boton).getBoundingClientRect();
}

function copiaDe(foto: HTMLImageElement, r: { left: number; top: number; width: number; height: number }, radio: string) {
  const copia = document.createElement("img");
  copia.src = foto.currentSrc || foto.src;
  copia.alt = "";
  copia.setAttribute("aria-hidden", "true");
  Object.assign(copia.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, objectFit: "cover", borderRadius: radio, pointerEvents: "none", margin: "0", zIndex: "60" });
  return copia;
}

/** La foto va desde la tarjeta hasta su lugar en la hoja, que entra al mismo tiempo desde abajo. */
export function crecerFoto(dialogo: HTMLDialogElement, panel: HTMLElement, desde: DOMRect) {
  const foto = panel.querySelector<HTMLImageElement>("header img");
  if (!foto || quieto() || !desde.width) return;
  // La hoja está en viaje: el destino es dónde va a quedar la foto cuando llegue.
  const f = foto.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  const d = dialogo.getBoundingClientRect();
  const hasta = { left: f.left, top: f.top - p.top + d.top, width: f.width, height: f.height };
  const escala = Math.max(desde.width / hasta.width, desde.height / hasta.height);
  const x = desde.left + desde.width / 2 - (hasta.left + hasta.width / 2);
  const y = desde.top + desde.height / 2 - (hasta.top + hasta.height / 2);
  const recorteX = Math.max(0, (hasta.width - desde.width / escala) / 2);
  const recorteY = Math.max(0, (hasta.height - desde.height / escala) / 2);

  const copia = copiaDe(foto, hasta, getComputedStyle(foto).borderRadius);
  dialogo.append(copia);
  foto.style.visibility = "hidden";
  const viaje = copia.animate(
    [
      { transform: `translate(${x}px, ${y}px) scale(${escala})`, clipPath: `inset(${recorteY}px ${recorteX}px round 14px)` },
      { transform: "none", clipPath: "inset(0 round 14px)" },
    ],
    { duration: 420, easing: HOJA },
  );
  const terminar = () => {
    foto.style.visibility = "";
    copia.remove();
  };
  viaje.onfinish = terminar;
  viaje.oncancel = terminar;
  // Si se cierra o se arrastra antes de llegar, la copia no queda flotando.
  const cortar = () => viaje.cancel();
  dialogo.addEventListener("close", cortar, { once: true });
  panel.addEventListener("pointerdown", cortar, { once: true });
}

/** Una copia chica de la foto (o un punto del color del local) salta hasta la barra del carrito. */
export function saltarAlCarrito(desde: DOMRect, foto: HTMLImageElement | null, color: string) {
  if (quieto() || !desde.width || typeof HTMLElement.prototype.showPopover !== "function") return;
  const lado = foto ? 64 : 26;
  const inicio = { left: desde.left + desde.width / 2 - lado / 2, top: desde.top + desde.height / 2 - lado / 2, width: lado, height: lado };
  const pieza: HTMLElement = foto ? copiaDe(foto, inicio, "50%") : document.createElement("span");
  if (!foto) Object.assign(pieza.style, { position: "fixed", left: `${inicio.left}px`, top: `${inicio.top}px`, width: `${lado}px`, height: `${lado}px`, borderRadius: "50%", background: color, pointerEvents: "none", margin: "0" });
  // Por encima de la hoja, que todavía se está cerrando.
  Object.assign(pieza.style, { right: "auto", bottom: "auto", padding: "0", border: "0", overflow: "hidden" });
  pieza.popover = "manual";
  document.body.append(pieza);
  pieza.showPopover();

  // El contador de la barra: al margen izquierdo, 16 px abajo (o donde esté si ya se ve).
  const ancho = document.documentElement.clientWidth;
  const x = (ancho - Math.min(ancho - 32, 576)) / 2 + 32 - (inicio.left + lado / 2);
  const y = window.innerHeight - 48 - (inicio.top + lado / 2);
  const cima = Math.min(0, y) - 70;
  // Dos movimientos a la vez hacen el arco: parejo a los costados, salto y caída en vertical.
  pieza.animate([{ translate: "0 0" }, { translate: `${x * 0.45}px ${cima}px`, offset: 0.38, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" }, { translate: `${x}px ${y}px` }], { duration: 560, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)", fill: "forwards" });
  const achicar = pieza.animate([{ scale: 1 }, { scale: 1.08, offset: 0.35 }, { scale: 0.45, opacity: 1, offset: 0.92 }, { scale: 0.3, opacity: 0 }], { duration: 560, fill: "forwards" });
  achicar.onfinish = () => pieza.remove();
  achicar.oncancel = () => pieza.remove();
}

/** El importe que se muestra sube (o baja) contando hasta el real. */
export function useMontoContado(real: number): number {
  const [visto, setVisto] = useState(real);
  const actual = useRef(real);
  useEffect(() => {
    const desde = actual.current;
    if (desde === real) return;
    const duracion = quieto() ? 0 : 420;
    const comienzo = performance.now();
    let cuadro = requestAnimationFrame(function paso(ahora) {
      const t = duracion ? Math.min(1, Math.max(0, (ahora - comienzo) / duracion)) : 1;
      // En pesos enteros: los centavos no titilan.
      actual.current = t === 1 ? real : Math.round((desde + (real - desde) * (1 - (1 - t) ** 3)) / 100) * 100;
      setVisto(actual.current);
      if (t < 1) cuadro = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [real]);
  return visto;
}
