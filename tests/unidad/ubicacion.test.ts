import { describe, expect, it } from "vitest";
import { DATOS_VACIOS, ubicacionVigente } from "@/componentes/menu/datos-cliente";
import { enlaceMapa, esUbicacion, ubicacionDe } from "@/lib/ubicacion";
import { UbicacionEnMapa } from "@/lib/ubicacion-esquema";
import { mensajeParaLocal, mensajeParaRepartidor } from "@/modulos/whatsapp";

const CASA = { lat: -26.836812, lng: -65.168204 };

describe("ubicación en el mapa", () => {
  it("valida el punto, redondea y arma el enlace", () => {
    expect(UbicacionEnMapa.parse({ lat: -26.83681249, lng: -65.16820351 })).toEqual(CASA);
    expect(UbicacionEnMapa.safeParse({ lat: 91, lng: 0 }).success).toBe(false);
    expect(UbicacionEnMapa.safeParse({ lat: Number.NaN, lng: 0 }).success).toBe(false);
    expect(UbicacionEnMapa.safeParse({ lat: 1 }).success).toBe(false);
    expect(enlaceMapa(CASA)).toBe("https://www.google.com/maps/search/?api=1&query=-26.836812,-65.168204");
    expect([ubicacionDe(null, null), ubicacionDe(0, 0)]).toEqual([null, { lat: 0, lng: 0 }]);
    expect([esUbicacion(CASA), esUbicacion({ lat: "1", lng: 2 }), esUbicacion(null)]).toEqual([true, false, false]);
  });

  it("el pin recordado vale solo para la misma dirección", () => {
    const datos = { ...DATOS_VACIOS, neighborhood: "Centro", street: "Mz 5, casa 12", location: CASA, locationFor: "centro|mz 5, casa 12" };
    expect(ubicacionVigente(datos)).toEqual(CASA);
    expect(ubicacionVigente({ ...datos, street: "Mz 9, casa 1" })).toBeNull();
    expect(ubicacionVigente({ ...datos, street: "Mz 9, casa 1", locationFor: "" })).toEqual(CASA);
  });

  it("va en el mensaje al local y en el del delivery, con lo que hay que cobrar", () => {
    const address = { neighborhood: "Centro", street: "Mz 5, casa 12", reference: "portón negro", location: CASA };
    const local = mensajeParaLocal(
      { code: "K7P2", fulfillment: "DELIVERY", paymentMethod: "CASH", items: [], subtotalCents: 100, deliveryFeeCents: 0, totalCents: 100 },
      { name: "Ana", phone: "381", address, note: "", changeForCents: null },
      "https://x.test",
    );
    expect(local).toContain(`*Ubicación:* ${enlaceMapa(CASA)}`);

    const pedido = { code: "K7P2", customerName: "Ana", customerPhone: "+5493815551234", address, totalCents: 1_200_000, paymentMethod: "CASH" as const, cashChangeForCents: 2_000_000, paidAt: null };
    const delivery = mensajeParaRepartidor(pedido).replace(/\u00a0/g, " ");
    expect(delivery).toBe(`*Entrega K7P2*\nAna · +5493815551234\nCentro, Mz 5, casa 12\nportón negro\n${enlaceMapa(CASA)}\nCobrar $ 12.000 en efectivo (paga con $ 20.000).`);
    expect(mensajeParaRepartidor({ ...pedido, paidAt: "2026-12-30" })).toContain("Ya está cobrado.");
  });
});
