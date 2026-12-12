/**
 * Abono de cada local (Fase 10). Archivo puro: lo usan el servidor y la pantalla de la plataforma.
 * Las fechas son días (AAAA-MM-DD) en la hora de Argentina; `paidUntil` es el último día cubierto.
 */

export const DIAS_AVISO_VENCIMIENTO = 5;

export type EstadoAbono =
  | { tipo: "SIN_CARGO" }
  | { tipo: "SIN_PAGOS" }
  | { tipo: "AL_DIA"; hasta: string }
  | { tipo: "POR_VENCER"; hasta: string; dias: number }
  | { tipo: "ATRASADO"; hasta: string; dias: number };

const MS_DIA = 86_400_000;
const aUtc = (dia: string) => Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)));
const deUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Días de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_DIA);
}

export function sumarDias(dia: string, dias: number): string {
  return deUtc(aUtc(dia) + dias * MS_DIA);
}

/** Suma meses respetando el fin de mes: 31/01 + 1 mes = 28/02 (o 29). */
export function sumarMeses(dia: string, meses: number): string {
  const anio = Number(dia.slice(0, 4));
  const mes = Number(dia.slice(5, 7)) - 1 + meses;
  const diaMes = Number(dia.slice(8, 10));
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return deUtc(Date.UTC(anio, mes, Math.min(diaMes, ultimo)));
}

export function estadoAbono(local: { monthlyFeeCents: number; paidUntil: string | null }, hoy: string): EstadoAbono {
  if (!local.paidUntil) return local.monthlyFeeCents > 0 ? { tipo: "SIN_PAGOS" } : { tipo: "SIN_CARGO" };
  const dias = diasEntre(hoy, local.paidUntil);
  if (dias < 0) return { tipo: "ATRASADO", hasta: local.paidUntil, dias: -dias };
  if (dias < DIAS_AVISO_VENCIMIENTO) return { tipo: "POR_VENCER", hasta: local.paidUntil, dias };
  return { tipo: "AL_DIA", hasta: local.paidUntil };
}

/**
 * Hasta cuándo queda cubierto después de un pago. Sigue desde el último día pago (si debía meses, el
 * pago los cubre); si nunca pagó, cuenta desde el día del pago.
 */
export function cubreHasta(paidUntil: string | null, pagadoEl: string, meses: number): string {
  return sumarMeses(paidUntil ?? sumarDias(pagadoEl, -1), meses);
}

/** "12/12/2026". */
export function fechaCorta(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

export function textoAbono(estado: EstadoAbono): string {
  switch (estado.tipo) {
    case "SIN_CARGO":
      return "Sin cargo";
    case "SIN_PAGOS":
      return "Sin pagos registrados";
    case "AL_DIA":
      return `Pago hasta el ${fechaCorta(estado.hasta)}`;
    case "POR_VENCER":
      return estado.dias === 0 ? "Vence hoy" : `Vence en ${estado.dias} ${estado.dias === 1 ? "día" : "días"}`;
    case "ATRASADO":
      return `Atrasado ${estado.dias} ${estado.dias === 1 ? "día" : "días"}`;
  }
}
