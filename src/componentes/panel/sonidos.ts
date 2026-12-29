/**
 * Los sonidos de pedido nuevo, como listas de notas: se sintetizan con Web Audio, sin archivos.
 * Archivo puro; quien los toca es `alerta-sonido.ts`.
 */

export type TipoSonido = "campana" | "timbre" | "alarma" | "pitidos" | "ninguno";
/** `t` y `dura` en segundos; `f` en hercios; `v` de 0 a 1. */
export type Nota = { t: number; f: number; dura: number; v: number; onda: OscillatorType };

/** Cada cuánto vuelve a sonar mientras haya un pedido sin confirmar. */
export const REPETIR_CADA_MS = 10_000;

/** Golpe metálico: los parciales de una campana no son múltiplos exactos, y los agudos se apagan antes. */
const golpe = (t: number, f: number, dura: number): Nota[] =>
  [
    [1, 0.5, 1],
    [2.76, 0.3, 0.6],
    [5.4, 0.18, 0.35],
  ].map(([parcial, v, resto]) => ({ t, f: f * parcial, dura: dura * resto, v, onda: "sine" }));

const dingDong = (t: number): Nota[] => [
  ...[1, 2, 3].map((a): Nota => ({ t, f: 784 * a, dura: 0.7 / a, v: 0.5 / a, onda: "triangle" })),
  ...[1, 2, 3].map((a): Nota => ({ t: t + 0.42, f: 587 * a, dura: 1.1 / a, v: 0.5 / a, onda: "triangle" })),
];

export const NOTAS: Record<TipoSonido, Nota[]> = {
  campana: [0, 0.22, 0.44, 1.1, 1.32, 1.54].flatMap((t) => golpe(t, 1480, 0.9)),
  timbre: [...dingDong(0), ...dingDong(1.5)],
  alarma: Array.from({ length: 10 }, (_, i): Nota => ({ t: i * 0.2, f: i % 2 ? 740 : 988, dura: 0.19, v: 0.32, onda: "square" })),
  pitidos: [880, 880, 1175, 880, 880, 1175].map((f, i): Nota => ({ t: i * 0.25 + (i > 2 ? 0.3 : 0), f, dura: 0.22, v: 0.6, onda: "triangle" })),
  ninguno: [],
};

export const SONIDOS: { tipo: TipoSonido; nombre: string; detalle: string }[] = [
  { tipo: "campana", nombre: "Campana de cocina", detalle: "Como la del mostrador cuando sale un plato." },
  { tipo: "timbre", nombre: "Timbre", detalle: "Ding dong, más suave." },
  { tipo: "alarma", nombre: "Alarma", detalle: "La que más se hace notar, para un local con ruido." },
  { tipo: "pitidos", nombre: "Pitidos", detalle: "Cortos y agudos." },
  { tipo: "ninguno", nombre: "Sin sonido", detalle: "Los pedidos aparecen en la pantalla, en silencio." },
];

export type ConfigSonido = { tipo: TipoSonido; repetir: boolean };
export const SONIDO_INICIAL: ConfigSonido = { tipo: "campana", repetir: true };

/** Lo guardado en el dispositivo. Si no se entiende, vale la configuración inicial. */
export function leerConfigSonido(crudo: string | null): ConfigSonido {
  try {
    const c = JSON.parse(crudo ?? "null") as Partial<ConfigSonido> | null;
    if (!c || !SONIDOS.some((s) => s.tipo === c.tipo)) return SONIDO_INICIAL;
    return { tipo: c.tipo!, repetir: c.repetir !== false };
  } catch {
    return SONIDO_INICIAL;
  }
}
