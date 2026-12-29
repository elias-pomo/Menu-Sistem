import { describe, expect, it } from "vitest";
import { leerConfigSonido, NOTAS, REPETIR_CADA_MS, SONIDO_INICIAL, SONIDOS } from "@/componentes/panel/sonidos";

describe("sonidos del panel", () => {
  it("cada sonido termina bastante antes de repetirse y no supera el volumen máximo", () => {
    for (const { tipo } of SONIDOS) {
      for (const n of NOTAS[tipo]) {
        expect(n.t + n.dura).toBeLessThan(REPETIR_CADA_MS / 2000);
        expect(n.v).toBeGreaterThan(0);
        expect(n.v).toBeLessThanOrEqual(1);
      }
      expect(NOTAS[tipo].length > 0).toBe(tipo !== "ninguno");
    }
  });

  it("si lo guardado falta o no se entiende, vale la configuración inicial", () => {
    for (const crudo of [null, "", "{", "5", '{"tipo":"bocina"}']) expect(leerConfigSonido(crudo)).toEqual(SONIDO_INICIAL);
    expect(leerConfigSonido('{"tipo":"timbre","repetir":false}')).toEqual({ tipo: "timbre", repetir: false });
  });
});
