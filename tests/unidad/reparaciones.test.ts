import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { mensajeReparacionNueva } from "@/modulos/notificaciones/mensaje";
import { nombreEquipo } from "@/modulos/reparaciones/equipos";
import { ReparacionNueva, TrabajoCambios } from "@/modulos/reparaciones/esquemas";
import { ESTADOS_REPARACION, estaActiva, NOMBRE_DIAGNOSTICO, puedePresupuestarse, quedoSinArreglo, siguientePaso, textoReparacion } from "@/modulos/reparaciones/estados";
import { mensajeReparacion } from "@/modulos/reparaciones/mensajes";

const base = () => ({
  clientRequestId: randomUUID(),
  deviceType: "PHONE",
  deviceBrand: "Samsung",
  deviceModel: "Galaxy A54",
  services: [{ id: randomUUID(), expectedCents: 100 }],
  diagnosis: false,
  fault: "No carga",
  details: null,
  intake: "DROP_OFF",
  customer: { name: "Ana", phone: "381 555 1234" },
  address: null,
});
const errores = (datos: unknown) => {
  const r = ReparacionNueva.safeParse(datos);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("estados de una reparación", () => {
  it("avanza de a un paso y termina en entregada", () => {
    expect(siguientePaso("REQUESTED")).toBe("RECEIVED");
    expect(siguientePaso("READY")).toBe("DELIVERED");
    expect(ESTADOS_REPARACION.filter((e) => siguientePaso(e) === null)).toEqual(["DELIVERED", "CANCELLED"]);
    expect(ESTADOS_REPARACION.filter((e) => !estaActiva(e))).toEqual(["DELIVERED", "CANCELLED"]);
  });
});

describe("validación de la solicitud", () => {
  it("acepta una solicitud completa y normaliza el celular", () => {
    expect(ReparacionNueva.parse(base()).customer.phone).toBe("+5493815551234");
  });
  it("pide trabajos o revisión, nunca los dos ni ninguno", () => {
    expect(errores({ ...base(), services: [] })).toEqual(["services"]);
    expect(errores({ ...base(), diagnosis: true })).toEqual(["services"]);
    expect(errores({ ...base(), services: [], diagnosis: true })).toEqual([]);
  });
  it("marca todo lo que falta de una sola vez, y no se rompe con basura", () => {
    expect(errores({ ...base(), services: [], deviceBrand: "", intake: "HOME_PICKUP" })).toEqual(["deviceBrand", "services", "address.street"]);
    for (const basura of [null, "x", [], { services: 3 }]) expect(errores(basura).length).toBeGreaterThan(0);
  });
  it("no acepta trabajos repetidos", () => {
    const { services } = base();
    expect(errores({ ...base(), services: [...services, ...services] })).toEqual(["services"]);
  });
  it("pide dirección solo para el retiro a domicilio", () => {
    expect(errores({ ...base(), intake: "HOME_PICKUP" })).toEqual(["address.street"]);
  });
  it("editar un trabajo sin mandar la descripción no la borra", () => {
    expect(TrabajoCambios.parse({ isActive: false })).toEqual({ isActive: false });
  });
});

describe("presupuesto", () => {
  it("se manda solo con el equipo en el local", () => {
    expect(ESTADOS_REPARACION.filter(puedePresupuestarse)).toEqual(["RECEIVED", "REPAIRING"]);
  });
  it("queda sin arreglo si lo rechazan y no había otro trabajo pedido", () => {
    expect(quedoSinArreglo({ quoteStatus: "REJECTED", items: [] })).toBe(true);
    expect(quedoSinArreglo({ quoteStatus: "REJECTED", items: [{ name: NOMBRE_DIAGNOSTICO }] })).toBe(true);
    expect(quedoSinArreglo({ quoteStatus: "REJECTED", items: [{ name: "Batería" }] })).toBe(false);
    expect(quedoSinArreglo({ quoteStatus: null, items: [] })).toBe(false);
  });
  it("el seguimiento lo anuncia mientras espera respuesta", () => {
    expect(textoReparacion("RECEIVED", "DROP_OFF", { status: "PENDING", sinArreglo: false })).toContain("presupuesto");
    expect(textoReparacion("CANCELLED", "DROP_OFF", { status: "PENDING", sinArreglo: false })).toBe("La reparación se canceló.");
  });
  it("el WhatsApp lleva el precio y el link; al entregar, la garantía", () => {
    const r = { code: "K7P2", deviceType: "PHONE", deviceBrand: "Samsung", deviceModel: "A54", intake: "DROP_OFF", customerName: "Ana Paz" } as const;
    const negocio = { name: "Niko Celu", address: null };
    const conPrecio = mensajeReparacion({ ...r, status: "RECEIVED", quote: { status: "PENDING", items: [{ name: "Batería", priceCents: 4_800_000 }] } }, negocio, "https://x/r");
    expect(conPrecio.replace(/\s/g, " ")).toContain("el arreglo sale $ 48.000");
    expect(conPrecio).toContain("https://x/r");
    expect(mensajeReparacion({ ...r, status: "DELIVERED", warrantyUntil: "2027-03-24" }, negocio, "https://x/r")).toContain("garantía hasta el 24/03/2027");
  });
});

describe("mensajes", () => {
  it("no repite la marca si ya está en el modelo", () => {
    expect(nombreEquipo({ deviceBrand: "iPhone", deviceModel: "iphone 13" })).toBe("iphone 13");
    expect(nombreEquipo({ deviceBrand: "Samsung", deviceModel: "Galaxy A54" })).toBe("Samsung Galaxy A54");
  });
  it("el aviso lleva al Taller y no inventa un precio si hay que revisar", () => {
    const m = mensajeReparacionNueva({ code: "K7P2", equipo: "Samsung A54", customerName: "Ana", totalCents: null });
    expect(m).toMatchObject({ title: "Reparación nueva K7P2", body: "Samsung A54 · Revisar · Ana", url: "/admin/reparaciones" });
  });
  it("el WhatsApp cambia según el estado y deja de mandar el link al terminar", () => {
    const r = { code: "K7P2", deviceType: "PHONE", deviceBrand: "Samsung", deviceModel: "A54", intake: "DROP_OFF", customerName: "Ana Paz" } as const;
    const negocio = { name: "Niko Celu", address: "Av. 1" };
    expect(mensajeReparacion({ ...r, status: "READY" }, negocio, "https://x/r")).toBe(
      "¡Hola Ana! Te escribimos de Niko Celu por tu celular Samsung A54 (reparación K7P2). ¡Quedó listo! Ya podés pasar a buscarlo en Av. 1.\nSeguila acá: https://x/r",
    );
    expect(mensajeReparacion({ ...r, status: "DELIVERED" }, negocio, "https://x/r")).not.toContain("https://");
  });
});
