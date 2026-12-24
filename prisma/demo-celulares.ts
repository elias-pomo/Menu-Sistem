import type { Demo } from "./demos";

/**
 * Accesorios de celular y servicio técnico, para mostrarle a un cliente: estilo Banco, trabajos de
 * taller con precio y reparaciones en curso. Nombre, precios y direcciones inventados.
 */
export const CELULARES: Demo = {
  slug: "demo-celulares",
  name: "Niko Celu",
  address: "9 de Julio 877, San Miguel de Tucumán",
  whatsappE164: "+5493815550106",
  primaryColor: "#f5b335",
  menuStyle: "BANCO",
  deliveryEnabled: true,
  deliveryFeeCents: 250_000,
  minOrderCents: 0,
  acceptTransfer: true,
  transferAlias: "niko.celu.demo",
  transferHolder: "Niko Celu (demo)",
  showDescriptions: true,
  pendingAlertMinutes: 20,
  horarios: [1, 2, 3, 4, 5].flatMap((d): [number, string, string][] => [[d, "09:00", "13:00"], [d, "17:00", "21:00"]]).concat([[6, "09:30", "14:00"]]),
  grupos: {
    modelo: { name: "Modelo", min: 1, max: 1, opciones: [["iPhone 13"], ["iPhone 15"], ["Samsung A15"], ["Samsung A54"], ["Moto G84"], ["Redmi Note 13"]] },
    color: { name: "Color", min: 1, max: 1, opciones: [["Negro"], ["Transparente"], ["Azul"], ["Rosa", 0, true]] },
    conector: { name: "Conector", min: 1, max: 1, opciones: [["USB-C"], ["Lightning", 1_500], ["Micro USB"]] },
  },
  categorias: [
    {
      nombre: "Fundas",
      productos: [
        { n: "Funda de silicona", p: 9_500, d: "Mate, con interior de microfibra.", g: ["modelo", "color"], t: ["más vendida"] },
        { n: "Funda antigolpes", p: 14_900, d: "Esquinas reforzadas.", g: ["modelo"] },
        { n: "Funda transparente", p: 7_800, d: "No se pone amarilla.", g: ["modelo"] },
        { n: "Funda para tablet", p: 24_500, d: "Con tapa y apoyo, 10 pulgadas.", agotado: true },
      ],
    },
    {
      nombre: "Vidrios templados",
      productos: [
        { n: "Vidrio templado 9H", p: 6_500, d: "Colocación incluida en el local.", g: ["modelo"] },
        { n: "Vidrio antiespía", p: 11_900, d: "Solo se ve de frente.", g: ["modelo"] },
        { n: "Protector de cámara", p: 5_200, g: ["modelo"] },
      ],
    },
    {
      nombre: "Cargadores y cables",
      productos: [
        { n: "Cargador rápido 25 W", p: 21_900, d: "Entrada USB-C.", t: ["oferta"] },
        { n: "Cable reforzado 1 m", p: 8_900, d: "Mallado, carga y datos.", g: ["conector"] },
        { n: "Cargador para auto", p: 13_500, d: "Dos salidas." },
        { n: "Power bank 10.000 mAh", p: 38_900, d: "Carga dos equipos a la vez." },
      ],
    },
    {
      nombre: "Audio",
      productos: [
        { n: "Auriculares inalámbricos", p: 34_900, d: "Hasta 20 horas con el estuche." },
        { n: "Auriculares con cable", p: 9_900, d: "Con micrófono." },
        { n: "Parlante portátil", p: 42_000, d: "Resiste salpicaduras." },
      ],
    },
    {
      nombre: "Soportes y más",
      productos: [
        { n: "Soporte para auto", p: 15_900, d: "Se agarra de la rejilla." },
        { n: "Memoria 128 GB", p: 18_500 },
        { n: "Smartwatch deportivo", p: 64_900, d: "Pulso, pasos y notificaciones." },
      ],
    },
  ],
  demanda: [0, 4, 3, 3, 4, 5, 3],
  minutosEstimados: [20, 40],
  taller: {
    trabajos: [
      ["Cambio de pantalla", 95_000, "Repuesto y colocación."],
      ["Cambio de batería", 48_000, "Repuesto y colocación."],
      ["Pin de carga", 35_000, "Cuando no carga o hay que mover el cable."],
      ["Cambio de cámara", 52_000, null],
      ["Micrófono o parlante", 32_000, null],
      ["Botones", 28_000, "Encendido y volumen."],
      ["Limpieza por humedad", 30_000, "Si se mojó, no lo cargues: traelo cuanto antes."],
      ["Software y desbloqueo de cuenta propia", 25_000, "Con comprobante de compra."],
    ],
    reparaciones: [
      { estado: "REQUESTED", horas: 1, equipo: ["PHONE", "Samsung", "Galaxy A54"], trabajos: [0], falla: "Se cayó y la pantalla quedó con rayas", detalles: "El táctil anda en la mitad de arriba." },
      { estado: "REQUESTED", horas: 3, equipo: ["PHONE", "Motorola", "Moto G84"], trabajos: [], falla: "Se apaga solo", retiro: true },
      { estado: "RECEIVED", horas: 22, equipo: ["TABLET", "Lenovo", "Tab M10"], trabajos: [2], falla: "No carga" },
      { estado: "REPAIRING", horas: 28, equipo: ["PHONE", "iPhone", "iPhone 13"], trabajos: [0, 1], falla: "Vidrio roto y la batería dura poco" },
      { estado: "READY", horas: 50, equipo: ["PHONE", "Xiaomi", "Redmi Note 13"], trabajos: [4], falla: "No me escuchan en las llamadas" },
      { estado: "DELIVERED", horas: 74, equipo: ["PHONE", "Samsung", "Galaxy A15"], trabajos: [1], falla: "Se descarga en dos horas" },
    ],
  },
};
