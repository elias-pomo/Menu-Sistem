import type { Demo } from "./demos";

const pesos = (n: number) => n * 100;

/** Lo que lleva cualquier sándwich: agregados con precio y lo que se puede sacar. */
const SANDWICH = ["agregados", "sin"];

/**
 * Casa de comidas de barrio: sándwiches de milanesa, lomitos, hamburguesas, milanesas al plato, pizzas,
 * empanadas y papas. Mediodía y noche, con pedidos también por WhatsApp. Nombre, precios y dirección inventados.
 */
export const ROTISERIA: Demo = {
  slug: "demo-rotiseria",
  name: "Casa de comida Los primos",
  address: "Av. Colón 640, San Miguel de Tucumán",
  whatsappE164: "+5493815550107",
  whatsappOrders: true,
  primaryColor: "#a63a26",
  menuStyle: "VEREDA",
  deliveryEnabled: true,
  deliveryFeeCents: pesos(1_500),
  minOrderCents: pesos(8_000),
  acceptTransfer: true,
  transferAlias: "losprimos.ejemplo",
  transferHolder: "Los primos",
  showDescriptions: true,
  pendingAlertMinutes: 10,
  // Lunes a la noche cerrado; viernes y sábado hasta la 01:30.
  horarios: [
    [0, "20:00", "00:00"],
    [1, "11:30", "15:00"],
    ...[2, 3, 4].flatMap((d): [number, string, string][] => [[d, "11:30", "15:00"], [d, "20:00", "00:00"]]),
    ...[5, 6].flatMap((d): [number, string, string][] => [[d, "11:30", "15:00"], [d, "20:00", "01:30"]]),
  ],
  grupos: {
    milanesa: { name: "Milanesa de", min: 1, max: 1, opciones: [["Carne"], ["Pollo"]] },
    tamanoSandwich: { name: "Tamaño", min: 1, max: 1, opciones: [["Común"], ["Especial (pan de 30 cm)", 3_500]] },
    medallones: { name: "Medallones", min: 1, max: 1, opciones: [["Simple"], ["Doble", 3_000], ["Triple", 5_500]] },
    agregados: {
      name: "Agregados",
      min: 0,
      max: 4,
      opciones: [["Jamón", 1_000], ["Queso", 1_000], ["Huevo frito", 900], ["Panceta", 1_500], ["Cheddar", 1_300], ["Papas adentro", 1_000], ["Palta", 1_800, true]],
    },
    sin: { name: "¿Le sacamos algo?", kind: "REMOVE", min: 0, max: 5, opciones: [["Sin lechuga"], ["Sin tomate"], ["Sin mayonesa"], ["Sin mostaza"], ["Sin ají"]] },
    guarnicion: { name: "Guarnición", min: 1, max: 1, opciones: [["Papas fritas"], ["Puré"], ["Ensalada mixta"], ["Arroz"], ["Papas a caballo", 1_800]] },
    tamanoPizza: { name: "Tamaño", min: 1, max: 1, opciones: [["Media (4 porciones)"], ["Entera (8 porciones)", 5_000]] },
    coccion: { name: "Cocción", min: 1, max: 1, opciones: [["Al horno"], ["Fritas"]] },
    tamanoPapas: { name: "Tamaño", min: 1, max: 1, opciones: [["Para uno"], ["Para compartir", 3_500]] },
  },
  categorias: [
    {
      nombre: "Sándwiches de milanesa",
      productos: [
        { n: "Sándwich de milanesa clásico", p: 8_500, d: "Pan sanguchero, lechuga, tomate, mayonesa y ají.", g: ["milanesa", "tamanoSandwich", ...SANDWICH], t: ["más pedido"] },
        { n: "Sándwich de milanesa completo", p: 10_500, d: "Con jamón, queso, huevo frito, lechuga, tomate y mayonesa.", g: ["milanesa", "tamanoSandwich", ...SANDWICH], t: ["más pedido"] },
        { n: "Sándwich de milanesa napolitano", p: 10_200, d: "Salsa de tomate, jamón, muzzarella gratinada y orégano.", g: ["milanesa", "tamanoSandwich", ...SANDWICH] },
        { n: "Sándwich de milanesa a la fugazza", p: 9_900, d: "Cebolla dorada, muzzarella y orégano.", g: ["milanesa", "tamanoSandwich", ...SANDWICH] },
        { n: "Sándwich de milanesa con cheddar y panceta", p: 11_500, d: "Cheddar fundido, panceta crocante y cebolla caramelizada.", g: ["milanesa", "tamanoSandwich", ...SANDWICH], t: ["nuevo"] },
        { n: "Sándwich de milanesa de berenjena", p: 7_900, d: "Berenjena rebozada, queso, lechuga y tomate.", g: ["tamanoSandwich", ...SANDWICH], t: ["vegetariano"] },
      ],
    },
    {
      nombre: "Lomitos",
      productos: [
        { n: "Lomito simple", p: 10_900, d: "Lomo a la plancha, lechuga, tomate y mayonesa.", g: SANDWICH },
        { n: "Lomito completo", p: 12_900, d: "Lomo, jamón, queso, huevo frito, lechuga, tomate y mayonesa.", g: SANDWICH, t: ["más pedido"] },
        { n: "Lomito de la casa", p: 14_500, d: "Lomo, cheddar, panceta, cebolla caramelizada y salsa barbacoa.", g: SANDWICH },
        { n: "Lomito de pollo", p: 10_500, d: "Pechuga a la plancha, queso, lechuga, tomate y mayonesa.", g: SANDWICH },
        { n: "Lomito al plato", p: 15_900, d: "Lomo con jamón, queso y huevo, sin pan.", g: ["guarnicion"], agotado: true },
      ],
    },
    {
      nombre: "Hamburguesas",
      productos: [
        { n: "Hamburguesa clásica", p: 7_900, d: "Medallón casero, lechuga, tomate y mayonesa.", g: ["medallones", ...SANDWICH] },
        { n: "Hamburguesa completa", p: 9_500, d: "Jamón, queso, huevo frito, lechuga y tomate.", g: ["medallones", ...SANDWICH] },
        { n: "Hamburguesa con cheddar", p: 9_200, d: "Doble feta de cheddar, cebolla picada y kétchup.", g: ["medallones", ...SANDWICH], t: ["más pedida"] },
        { n: "Hamburguesa de lentejas", p: 7_500, d: "Medallón de lentejas, lechuga, tomate y mayonesa.", g: SANDWICH, t: ["vegetariana"] },
      ],
    },
    {
      nombre: "Milanesas al plato",
      productos: [
        { n: "Milanesa al plato", p: 11_500, d: "Rebozada en casa, con la guarnición que elijas.", g: ["milanesa", "guarnicion"] },
        { n: "Milanesa a la napolitana", p: 13_500, d: "Salsa de tomate, jamón, muzzarella y orégano.", g: ["milanesa", "guarnicion"], t: ["más pedida"] },
        { n: "Milanesa a caballo", p: 13_200, d: "Con dos huevos fritos.", g: ["milanesa", "guarnicion"] },
        { n: "Milanesa suiza", p: 13_900, d: "Salsa blanca y queso gratinado.", g: ["milanesa", "guarnicion"] },
        { n: "Milanesa para dos", p: 23_500, d: "Una napolitana gigante con dos huevos fritos.", g: ["milanesa", "guarnicion"] },
      ],
    },
    {
      nombre: "Pizzas",
      productos: [
        { n: "Pizza muzzarella", p: 5_500, d: "Salsa de tomate, muzzarella y aceitunas.", g: ["tamanoPizza"], t: ["más pedida"] },
        { n: "Pizza especial", p: 8_000, d: "Jamón, morrones y huevo duro.", g: ["tamanoPizza"] },
        { n: "Pizza napolitana", p: 7_000, d: "Rodajas de tomate, ajo y perejil.", g: ["tamanoPizza"] },
        { n: "Pizza fugazzeta", p: 7_000, d: "Cebolla, muzzarella y orégano.", g: ["tamanoPizza"] },
        { n: "Pizza calabresa", p: 7_800, d: "Muzzarella y longaniza calabresa.", g: ["tamanoPizza"] },
      ],
    },
    {
      nombre: "Empanadas",
      productos: [
        { n: "Empanada de carne", p: 1_600, d: "Cortada a cuchillo, por unidad.", g: ["coccion"], t: ["más pedida"] },
        { n: "Empanada de pollo", p: 1_500, d: "Por unidad.", g: ["coccion"] },
        { n: "Empanada de jamón y queso", p: 1_500, d: "Por unidad.", g: ["coccion"] },
        { n: "Empanada de mondongo", p: 1_600, d: "Por unidad. Solo los domingos.", g: ["coccion"], oculto: true },
        { n: "Docena de empanadas de carne", p: 17_500, d: "Doce de carne cortada a cuchillo, con limón.", g: ["coccion"] },
      ],
    },
    {
      nombre: "Papas",
      productos: [
        { n: "Papas fritas", p: 4_500, d: "Bastones cortados en el día.", g: ["tamanoPapas"] },
        { n: "Papas con cheddar y panceta", p: 7_200, d: "Con verdeo por arriba.", g: ["tamanoPapas"], t: ["más pedidas"] },
        { n: "Papas a la provenzal", p: 5_200, d: "Ajo y perejil.", g: ["tamanoPapas"] },
        { n: "Papas a caballo", p: 6_500, d: "Con dos huevos fritos.", g: ["tamanoPapas"] },
      ],
    },
    {
      nombre: "Bebidas",
      bebida: true,
      productos: [
        { n: "Gaseosa 1,5 L", p: 3_900 },
        { n: "Gaseosa 500 ml", p: 2_100 },
        { n: "Agua sin gas 500 ml", p: 1_700 },
        { n: "Agua saborizada 1,5 L", p: 3_200 },
        { n: "Cerveza rubia 1 L", p: 5_800 },
      ],
    },
  ],
  demanda: [3, 1, 2, 2, 3, 5, 5],
  minutosEstimados: [25, 45],
};
