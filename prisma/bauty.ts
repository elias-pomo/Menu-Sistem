/**
 * Carga Bauty Burger (primer cliente) con la carta, los precios y los datos que confirmó el 29/12/2026. Si ya
 * existe no toca nada: desde ahí la carta se cambia en el panel. Con --reset la vuelve a crear, salvo que tenga pedidos.
 *
 *   npm run db:bauty                 (local, sin usuario si no hay datos del dueño)
 *   npm run db:prod:bauty            (producción)
 *   npm run db:bauty -- --fotos      (solo pone las fotos de esta lista; no pisa las que subió el local)
 *
 * El repositorio es público: el titular de la cuenta y los datos del dueño salen del entorno (BAUTY_TITULAR,
 * BAUTY_DUENO_NOMBRE, BAUTY_DUENO_EMAIL, BAUTY_DUENO_CLAVE), nunca de este archivo.
 */
import "dotenv/config";
import { db } from "@/lib/bd";
// Directo: el index de autenticación arrastra next/navigation, que no carga fuera de Next.
import { hashearContrasena } from "@/modulos/autenticacion/contrasenas";

const SLUG = "bauty-burger";
const pesos = (n: number) => n * 100;
const foto = (nombre: string) => `/marcas/bauty/${nombre}.webp`;

type Grupo = { name: string; min: number; max: number; opciones: [string, number?][] };
type Producto = { n: string; p: number; d?: string; g?: string[]; f?: string };

const GRUPOS: Record<string, Grupo> = {
  tamano: { name: "Tamaño", min: 1, max: 1, opciones: [["Simple"], ["Doble", 1_000], ["Triple", 2_500]] },
  mayonesa: { name: "Mayonesa", min: 1, max: 1, opciones: [["De ajo"], ["De apio"]] },
  extrasBurger: { name: "Agregados", min: 0, max: 8, opciones: [["Baño de cheddar y bacon (hamburguesa y papas)", 5_000], ["Pileta de cheddar", 2_500], ["Carne", 2_500], ["Papas", 2_500], ["Jamón", 2_500], ["Queso", 2_500], ["Huevo", 2_500], ["Panceta", 2_500]] },
  extras: { name: "Agregados", min: 0, max: 6, opciones: [["Papas", 2_500], ["Jamón", 2_500], ["Queso", 2_500], ["Huevo", 2_500], ["Cheddar", 2_500], ["Panceta", 2_500]] },
  napolitana: { name: "¿Para cuántos?", min: 1, max: 1, opciones: [["Para 1"], ["Para 2", 12_000], ["Para 3", 20_000]] },
  napoBauty: { name: "¿Para cuántos?", min: 1, max: 1, opciones: [["Para 1"], ["Para 2", 12_000]] },
  caballo: { name: "¿Para cuántos?", min: 1, max: 1, opciones: [["Para 1"], ["Para 2", 12_000]] },
  suprema: { name: "¿Para cuántos?", min: 1, max: 1, opciones: [["Para 1"], ["Para 2", 8_000], ["Para 3", 15_000]] },
  mexicano: { name: "¿Para cuántos?", min: 1, max: 1, opciones: [["Para 1"], ["Para 2", 13_000], ["Para 3", 20_000]] },
  promoDos: { name: "Elegí tu promo", min: 1, max: 1, opciones: [["2 milanesas especiales de nalga"], ["2 hamburguesas dobles especiales"]] },
  promoUno: { name: "Elegí tu plato", min: 1, max: 1, opciones: [["Napolitana"], ["Mexicano"]] },
  pepsiMirinda: { name: "Bebida", min: 1, max: 1, opciones: [["Pepsi"], ["Mirinda"]] },
  gaseosa: { name: "Sabor", min: 1, max: 1, opciones: [["Pepsi"], ["Mirinda"], ["Seven Up"]] },
};

const BURGER = ["tamano", "extrasBurger"];
const burger = (n: string, d: string, f?: string, g = BURGER): Producto => ({ n, p: 11_500, d: `${d.charAt(0).toUpperCase()}${d.slice(1)}. Con papas, en pan de papa artesanal y medallón de 120 g.`, g, f });
const ESPECIAL = "Con jamón, queso, huevo y papas.";
const COMUN = "Con verduras y aderezos.";

const CATEGORIAS: { nombre: string; productos: Producto[] }[] = [
  {
    nombre: "Promos",
    productos: [
      { n: "Mexicano para 3", p: 36_000, d: "Con papas y una bebida de 2 litros.", g: ["pepsiMirinda", "extras"], f: "promo-mexicano" },
      { n: "2 milanesas o 2 hamburguesas", p: 30_000, d: "Milanesas de nalga de novillo o hamburguesas dobles, especiales. Con papas y 2 latas de Pepsi.", g: ["promoDos", "extras"], f: "promo-dos" },
      { n: "Napolitana o mexicano para 1", p: 17_000, d: "Con papas y una bebida de 2 litros.", g: ["promoUno", "pepsiMirinda", "extras"], f: "promo-uno" },
      { n: "Napolitana para 2", p: 30_000, d: "Con papas, huevos y una bebida de 2 litros.", g: ["pepsiMirinda", "extras"], f: "promo-napolitana-2" },
      { n: "Napolitana para 3", p: 35_000, d: "Con papas, huevos y una bebida de 2 litros.", g: ["pepsiMirinda", "extras"], f: "promo-napolitana-3" },
      { n: "Súper napolitana de molida para 4", p: 30_000, d: "Especial, con papas, huevos y una bebida de 2 litros.", g: ["pepsiMirinda", "extras"], f: "promo-molida" },
      { n: "Súper pizza bajón", p: 18_500, d: "Pizza especial con 2 huevos fritos y papas fritas, más una bebida de 2 litros.", g: ["pepsiMirinda", "extras"], f: "pizza-bajon" },
    ],
  },
  {
    nombre: "Burgers",
    productos: [
      burger("Clásica Bauty", "lechuga, tomate, aderezos, huevo, jamón y queso", "burger-clasica"),
      burger("Grand Bauty", "lechuga, tomate, salsa Bauty, cebolla, cheddar y panceta ahumada", "burger-grand"),
      burger("Mega Bauty", "cheddar y panceta ahumada", "burger-mega"),
      burger("Bauty XL", "cheddar, provoleta, cebolla crispy, mayonesa casera y huevo", "burger-xl"),
      burger("Americana", "cheddar, ketchup, mostaza, cebolla caramelizada y huevo"),
      burger("Bauty Blue", "queso roquefort, tomate cherry, cebolla morada y mayonesa de ajo o de apio", "burger-blue", ["tamano", "mayonesa", "extrasBurger"]),
      burger("Big Bauty", "cheddar, cebolla picada, pepinillos, lechuga y salsa Bauty", "burger-big"),
    ],
  },
  {
    nombre: "Sándwiches",
    productos: [
      { n: "Milanesa común", p: 10_000, d: COMUN, g: ["extras"] },
      { n: "Milanesa especial", p: 13_000, d: ESPECIAL, g: ["extras"], f: "milanesa" },
      { n: "Lomito común", p: 10_500, d: COMUN, g: ["extras"] },
      { n: "Lomito especial", p: 13_000, d: ESPECIAL, g: ["extras"] },
      { n: "Suprema común", p: 8_500, d: COMUN, g: ["extras"] },
      { n: "Suprema especial", p: 10_000, d: ESPECIAL, g: ["extras"] },
      { n: "Milanesa Bauty", p: 13_000, d: "Cheddar, panceta, huevo, cebolla caramelizada, verduras, aderezos y papas.", g: ["extras"], f: "milanesa-bauty" },
      { n: "Mila XXL", p: 15_000, d: "Triple capa de milanesa, especial: jamón, queso, huevo y papas.", g: ["extras"] },
      { n: "Milanesa de 40 cm especial", p: 22_000, d: ESPECIAL, g: ["extras"] },
      { n: "Sándwich de molida de 45 cm especial", p: 16_000, d: ESPECIAL, g: ["extras"], f: "sandwich-molida" },
    ],
  },
  {
    nombre: "Minutas",
    productos: [
      { n: "Napolitana", p: 15_000, d: "Con papas y huevos.", g: ["napolitana", "extras"], f: "napolitana" },
      { n: "Napo Bauty", p: 15_000, d: "Cheddar, cebolla verde y bacon. Con papas y huevos.", g: ["napoBauty", "extras"] },
      { n: "Suprema napolitana", p: 12_000, d: "Con papas y huevos.", g: ["suprema", "extras"] },
      { n: "Mexicano", p: 15_000, d: "Carne, jamón, queso, huevos, tomate y papas.", g: ["mexicano", "extras"], f: "mexicano" },
      { n: "Mila al caballo", p: 13_000, d: "Con papas y huevos.", g: ["caballo", "extras"] },
    ],
  },
  {
    nombre: "Pizzas",
    productos: [
      { n: "Pizza común", p: 10_000, d: "Salsa, queso, orégano y aceitunas.", g: ["extras"] },
      { n: "Pizza especial", p: 13_000, d: "Salsa, jamón, queso, orégano y aceitunas.", g: ["extras"] },
      { n: "Pizza fugazzeta", p: 13_000, d: "Salsa, queso, cebolla salteada, orégano y aceitunas.", g: ["extras"] },
      { n: "Pizza napolitana", p: 13_000, d: "Salsa, queso, tomate, orégano y aceitunas.", g: ["extras"] },
      { n: "Pizza bajón", p: 16_000, d: "Pizza especial con 2 huevos fritos y papas fritas.", g: ["extras"], f: "pizza-bajon" },
    ],
  },
  {
    nombre: "Papas fritas",
    productos: [
      { n: "Bandeja común", p: 7_000, g: ["extras"] },
      { n: "Bandeja gratinadas", p: 8_500, d: "Queso a elección.", g: ["extras"] },
      { n: "Papas Bauty", p: 10_000, d: "Cheddar, panceta, cebolla verde y salsa barbacoa.", g: ["extras"], f: "papas-bauty" },
    ],
  },
  {
    nombre: "Bebidas",
    productos: [
      { n: "Gaseosa de 2 litros", p: 4_000, d: "Pepsi, Mirinda o Seven Up.", g: ["gaseosa"] },
      { n: "Jugo Fresh de 1,5 litros", p: 2_000 },
      { n: "Lata de Pepsi", p: 2_000 },
    ],
  },
];

async function borrar(businessId: string) {
  if (await db.order.count({ where: { businessId } })) throw new Error(`${SLUG} ya tiene pedidos: no se borra.`);
  const where = { businessId };
  await db.$transaction([
    db.auditLog.deleteMany({ where }),
    db.productOptionGroup.deleteMany({ where }),
    db.option.deleteMany({ where }),
    db.product.deleteMany({ where }),
    db.optionGroup.deleteMany({ where }),
    db.category.deleteMany({ where }),
    db.openingHour.deleteMany({ where }),
    db.deliveryZone.deleteMany({ where }),
    db.pushSubscription.deleteMany({ where }),
    db.session.deleteMany({ where: { user: { businessId } } }),
    db.appUser.deleteMany({ where }),
    db.business.deleteMany({ where: { id: businessId } }),
  ]);
}

/** Por nombre de producto, y solo donde no hay foto o la que hay es de este script. */
async function ponerFotos(businessId: string) {
  let cambiadas = 0;
  for (const { n, f } of CATEGORIAS.flatMap((c) => c.productos)) {
    if (!f) continue;
    const { count } = await db.product.updateMany({
      where: { businessId, name: n, imageUrl: { startsWith: "/marcas/bauty/", not: foto(f) } },
      data: { imageUrl: foto(f) },
    });
    const { count: sinFoto } = await db.product.updateMany({ where: { businessId, name: n, imageUrl: null }, data: { imageUrl: foto(f) } });
    cambiadas += count + sinFoto;
  }
  console.log(`${SLUG}: ${cambiadas} fotos puestas.`);
}

async function main() {
  const existente = await db.business.findUnique({ where: { slug: SLUG } });
  if (existente && process.argv.includes("--fotos")) return ponerFotos(existente.id);
  if (existente && !process.argv.includes("--reset")) return console.log(`${SLUG} ya existe: no se modifica.`);
  if (existente) await borrar(existente.id);

  const { id: businessId } = await db.business.create({
    data: {
      slug: SLUG,
      name: "Bauty Burger",
      menuStyle: "PLANCHA",
      primaryColor: "#ff5a0a",
      logoUrl: foto("logo"),
      deliveryEnabled: true,
      deliveryFeeCents: pesos(500),
      address: "Av. Santo Cristo y Pje. Juan Posse, Banda del Río Salí",
      whatsappE164: "+5493814795099",
      acceptCash: true,
      acceptTransfer: true,
      transferAlias: "bauty.burger",
      transferHolder: process.env.BAUTY_TITULAR || "Bauty Burger",
      showPhotos: true,
      // Mediodía de 11 a 15 y noche de 20:30 a 1:30, todos los días.
      openingHours: { create: [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => [{ weekday, opensMin: 11 * 60, closesMin: 15 * 60 }, { weekday, opensMin: 20 * 60 + 30, closesMin: 90 }]) },
      // Una sola zona es la cobertura: el cliente la ve y escribe su barrio (hasta 60 caracteres).
      deliveryZones: { create: [{ name: "Banda del Río Salí, menos Alderetes, Pacará y San Andrés", feeCents: pesos(500), position: 0 }] },
    },
  });

  const grupos = new Map<string, string>();
  for (const [clave, g] of Object.entries(GRUPOS)) {
    const { id } = await db.optionGroup.create({
      data: { businessId, name: g.name, kind: "CHOICE", minSelect: g.min, maxSelect: g.max, options: { create: g.opciones.map(([name, extra = 0], position) => ({ name, priceDeltaCents: pesos(extra), position })) } },
    });
    grupos.set(clave, id);
  }

  for (const [posicion, c] of CATEGORIAS.entries()) {
    const { id: categoryId } = await db.category.create({ data: { businessId, name: c.nombre, position: posicion } });
    for (const [position, p] of c.productos.entries()) {
      await db.product.create({
        data: {
          businessId,
          categoryId,
          name: p.n,
          description: p.d ?? null,
          priceCents: pesos(p.p),
          imageUrl: p.f ? foto(p.f) : null,
          position,
          optionGroups: { create: (p.g ?? []).map((clave, i) => ({ groupId: grupos.get(clave)!, position: i })) },
        },
      });
    }
  }

  const { BAUTY_DUENO_EMAIL: email, BAUTY_DUENO_NOMBRE: nombre, BAUTY_DUENO_CLAVE: contrasena } = process.env;
  if (email && contrasena) await db.appUser.create({ data: { businessId, email: email.toLowerCase(), name: nombre || "Dueño", role: "OWNER", passwordHash: await hashearContrasena(contrasena) } });
  console.log(`${SLUG}: ${CATEGORIAS.length} categorías, ${CATEGORIAS.reduce((s, c) => s + c.productos.length, 0)} productos${email && contrasena ? " y el usuario dueño" : ""}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
