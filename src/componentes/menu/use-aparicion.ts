"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Los elementos de una lista aparecen al entrar en pantalla, en cascada corta. Se ocultan recién acá
 * (no en el HTML): si el JavaScript tarda o falla, la lista se ve igual. Los estilos están en
 * globals.css (`data-espera` y `data-aparece`). `clave` cambia cuando se agregan elementos.
 */
export function useAparicion<T extends HTMLElement>(activo: boolean, clave: unknown) {
  const lista = useRef<T>(null);

  useLayoutEffect(() => {
    const el = lista.current;
    if (!activo || !el || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pendientes = [...el.children].filter((li): li is HTMLElement => li instanceof HTMLElement && !("aparece" in li.dataset));
    for (const li of pendientes) li.dataset.espera = "";

    const observador = new IntersectionObserver(
      (entradas) => {
        // Cascada solo entre los que entran juntos, con tope: nunca se espera para tocar un producto.
        let orden = 0;
        for (const { isIntersecting, target } of entradas) {
          if (!isIntersecting) continue;
          const li = target as HTMLElement;
          li.style.animationDelay = `${Math.min(orden++, 6) * 35}ms`;
          delete li.dataset.espera;
          li.dataset.aparece = "";
          observador.unobserve(li);
        }
      },
      { rootMargin: "0px 0px 32px 0px" },
    );
    pendientes.forEach((li) => observador.observe(li));
    return () => {
      observador.disconnect();
      for (const li of pendientes) delete li.dataset.espera;
    };
  }, [activo, clave]);

  return lista;
}
