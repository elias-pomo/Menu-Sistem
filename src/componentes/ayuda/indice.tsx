"use client";

import { useEffect, useState } from "react";

export type Tema = { id: string; titulo: string };

/** Índice de la guía: marca el tema que se está leyendo. En el celular va plegado. */
export function Indice({ temas }: { temas: Tema[] }) {
  const [actual, setActual] = useState(temas[0].id);

  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.find((e) => e.isIntersecting);
        if (visible) setActual(visible.target.id);
      },
      // Una franja fina en el tercio de arriba: ahí está el tema que se lee.
      { rootMargin: "-25% 0px -70% 0px" },
    );
    for (const t of temas) {
      const el = document.getElementById(t.id);
      if (el) observador.observe(el);
    }
    return () => observador.disconnect();
  }, [temas]);

  const lista = (
    <ol>
      {temas.map((t) => (
        <li key={t.id}>
          <a href={`#${t.id}`} aria-current={actual === t.id ? "location" : undefined}>
            {t.titulo}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <nav className="ay-indice" aria-label="Temas">
        {lista}
      </nav>
      <details className="ay-indice-celular">
        <summary>Ir a un tema</summary>
        <nav aria-label="Temas, lista plegada" onClick={(e) => (e.target as HTMLElement).closest("a") && e.currentTarget.closest("details")?.removeAttribute("open")}>
          {lista}
        </nav>
      </details>
    </>
  );
}
