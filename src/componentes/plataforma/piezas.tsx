import { formatearPesos, type Centavos } from "@/lib/dinero";
import { fechaCorta, textoAbono, type EstadoAbono } from "@/modulos/plataforma/abono";

/** Piezas de la plataforma sin estado: sirven en el servidor y en el navegador. */

export const pesos = (centavos: number) => formatearPesos(centavos as Centavos);

export type Tono = "ok" | "aviso" | "mal" | "pausa" | "neutro";

export function tonoDe(estado: EstadoAbono, suspendido: boolean): Tono {
  if (suspendido) return "pausa";
  switch (estado.tipo) {
    case "AL_DIA":
      return "ok";
    case "POR_VENCER":
      return "aviso";
    case "ATRASADO":
    case "SIN_PAGOS":
      return "mal";
    default:
      return "neutro";
  }
}

/** "hace 5 min", "hace 3 h", "hace 4 días", "el 02/11". */
export function haceCuanto(iso: string, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60_000));
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `hace ${dias} ${dias === 1 ? "día" : "días"}`;
  return `el ${fechaCorta(iso.slice(0, 10))}`;
}

/** Talón del cupón: el vencimiento del abono, en grande, con el color del estado. */
export function Talon({ estado, suspendido, grande = false }: { estado: EstadoAbono; suspendido: boolean; grande?: boolean }) {
  const tono = tonoDe(estado, suspendido);
  const hasta = "hasta" in estado ? estado.hasta : null;
  return (
    <div data-tono={tono} className={`pf-talon flex shrink-0 flex-col justify-center ${grande ? "w-28 px-3 py-4 sm:w-40 sm:px-5 sm:py-5" : "w-28 px-3 py-3 sm:w-32 sm:px-4"}`}>
      <span className="text-xs font-medium text-pf-suave">{hasta ? "Pago hasta" : "Abono"}</span>
      <span className={`pf-titulo font-semibold leading-none ${grande ? "mt-1 text-3xl sm:text-4xl" : "mt-1 text-2xl"}`}>{hasta ? `${hasta.slice(8, 10)}/${hasta.slice(5, 7)}` : "—"}</span>
      <span className="mt-1.5 text-xs font-semibold leading-snug">{suspendido ? "Suspendido" : estado.tipo === "AL_DIA" ? "Al día" : textoAbono(estado)}</span>
    </div>
  );
}

export function Seccion({ titulo, children, accion }: { titulo: string; children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-pf-linea bg-pf-superficie">
      <header className="flex items-center justify-between gap-3 border-b border-pf-linea px-5 py-3.5">
        <h2 className="pf-titulo text-lg font-semibold">{titulo}</h2>
        {accion}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export const claseCampo = "h-12 w-full rounded-xl border border-pf-linea bg-white px-4 text-pf-tinta outline-none focus-visible:border-pf-sello focus-visible:ring-2 focus-visible:ring-pf-sello/25";
export const claseBoton = "inline-flex h-11 items-center justify-center rounded-xl bg-pf-sello px-5 font-semibold text-white transition-transform active:scale-[0.97] disabled:opacity-50";
export const claseBotonSuave = "inline-flex h-11 items-center justify-center rounded-xl border border-pf-linea bg-white px-4 font-medium text-pf-tinta transition-transform active:scale-[0.97] disabled:opacity-50";
