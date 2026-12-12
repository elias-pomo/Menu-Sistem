import { describe, expect, it } from "vitest";
import { cubreHasta, estadoAbono, sumarMeses, textoAbono } from "@/modulos/plataforma/abono";
import { LocalNuevo, PagoNuevo } from "@/modulos/plataforma/esquemas";
import { sugerirSlug } from "@/modulos/plataforma/slug";

describe("abono", () => {
  it("suma meses respetando el fin de mes y el año bisiesto", () => {
    expect(sumarMeses("2026-12-12", 1)).toBe("2027-01-12");
    expect(sumarMeses("2027-01-31", 1)).toBe("2027-02-28");
    expect(sumarMeses("2028-01-31", 1)).toBe("2028-02-29");
    expect(sumarMeses("2026-11-30", 14)).toBe("2028-01-30");
  });

  it("un pago sigue desde el último día pago; si nunca pagó, desde el día del pago", () => {
    expect(cubreHasta(null, "2026-12-12", 1)).toBe("2027-01-11");
    expect(cubreHasta("2027-01-11", "2027-01-05", 2)).toBe("2027-03-11");
    // Atrasado: el pago cubre primero los meses que debía.
    expect(cubreHasta("2026-10-11", "2026-12-12", 1)).toBe("2026-11-11");
  });

  it("estado según la fecha de hoy", () => {
    const hoy = "2026-12-12";
    expect(estadoAbono({ monthlyFeeCents: 0, paidUntil: null }, hoy)).toEqual({ tipo: "SIN_CARGO" });
    expect(estadoAbono({ monthlyFeeCents: 2_500_000, paidUntil: null }, hoy)).toEqual({ tipo: "SIN_PAGOS" });
    expect(estadoAbono({ monthlyFeeCents: 2_500_000, paidUntil: "2026-12-17" }, hoy)).toEqual({ tipo: "AL_DIA", hasta: "2026-12-17" });
    expect(estadoAbono({ monthlyFeeCents: 2_500_000, paidUntil: "2026-12-16" }, hoy)).toEqual({ tipo: "POR_VENCER", hasta: "2026-12-16", dias: 4 });
    expect(textoAbono(estadoAbono({ monthlyFeeCents: 1, paidUntil: hoy }, hoy))).toBe("Vence hoy");
    expect(textoAbono(estadoAbono({ monthlyFeeCents: 1, paidUntil: "2026-12-11" }, hoy))).toBe("Atrasado 1 día");
    expect(textoAbono(estadoAbono({ monthlyFeeCents: 1, paidUntil: "2026-11-12" }, hoy))).toBe("Atrasado 30 días");
  });
});

describe("alta de local", () => {
  const base = { name: "Rotisería", slug: "rotiseria", menuStyle: "MOSTRADOR", primaryColor: "#c2410c", ownerName: "Ana", ownerEmail: "ana@x.com", planName: "Básico", monthlyFeeCents: 0 };

  it("sugiere el link sin acentos, eñes ni signos", () => {
    expect(sugerirSlug("Pizzería Don Ñato")).toBe("pizzeria-don-nato");
    expect(sugerirSlug("  ¡Lo de Ana & Cía!  ")).toBe("lo-de-ana-cia");
  });

  it("rechaza links reservados o mal formados y acepta mayúsculas pasándolas a minúsculas", () => {
    for (const slug of ["plataforma", "admin", "ab", "-hola", "hola-", "con espacio"]) expect(LocalNuevo.safeParse({ ...base, slug }).success).toBe(false);
    expect(LocalNuevo.parse({ ...base, slug: "La-Esquina-2", ownerEmail: "ANA@X.COM" })).toMatchObject({ slug: "la-esquina-2", ownerEmail: "ana@x.com" });
  });

  it("un pago necesita monto, fecha y de 1 a 24 meses", () => {
    const pago = { amountCents: 2_500_000, paidOn: "2026-12-12", method: "Efectivo", months: 1 };
    expect(PagoNuevo.safeParse(pago).success).toBe(true);
    expect(PagoNuevo.safeParse({ ...pago, months: 25 }).success).toBe(false);
    expect(PagoNuevo.safeParse({ ...pago, amountCents: 0 }).success).toBe(false);
    expect(PagoNuevo.safeParse({ ...pago, method: "Cheque" }).success).toBe(false);
  });
});
