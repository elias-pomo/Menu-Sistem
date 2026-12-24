import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatearPesos } from "@/lib/dinero";
import type { TrabajoPublico } from "@/modulos/menu/tipos";

const A_LA_VISTA = 4;

/** Entrada al servicio técnico: los primeros trabajos con su precio y el botón para pedir la reparación. */
export function EntradaTaller({ slug, trabajos, sobreHero }: { slug: string; trabajos: TrabajoPublico[]; sobreHero: boolean }) {
  return (
    <section aria-labelledby="titulo-taller" className={`relative mx-auto max-w-2xl px-5 pb-3 ${sobreHero ? "-mt-14" : ""}`}>
      <div className="rounded-tarjeta border border-linea bg-superficie p-5 shadow-[0_14px_30px_-20px_rgb(10_40_60/0.55)]">
        <h2 id="titulo-taller" className="titulo text-[1.6rem]">
          Reparamos tu equipo
        </h2>
        {trabajos.length > 0 && (
          <ul className="mt-3 text-[16px]">
            {trabajos.slice(0, A_LA_VISTA).map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-4 border-b border-linea py-2.5 last:border-b-0">
                <span>{t.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{formatearPesos(t.priceCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href={`/${slug}/reparar`} className="presionable mt-3 flex h-14 items-center justify-between rounded-full bg-acento px-6 text-[17px] font-semibold text-sobre-acento">
          Pedir una reparación
          <ArrowRight className="size-5" aria-hidden />
        </Link>
        {trabajos.length > A_LA_VISTA && <p className="mt-3 text-center text-[14px] text-tinta-suave">Adentro están los {trabajos.length} arreglos con su precio.</p>}
      </div>
    </section>
  );
}
