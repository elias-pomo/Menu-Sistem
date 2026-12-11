import type { Demo } from "./demos";

/**
 * Minimarket de demostración: catálogo grande (con buscador y góndolas), fiambrería y verdulería por
 * peso, códigos internos y pedidos también por WhatsApp. Productos genéricos, sin marcas, y precios
 * inventados. Cada renglón es "nombre | precio"; con "| kg" el precio es por kilo, y "| agotado" u
 * "| oferta" marcan esos casos.
 */
const CATALOGO: Record<string, string> = {
  Almacén: `
    Aceite de girasol 1,5 L | 4200 | oferta
    Aceite de oliva extra virgen 500 ml | 9800
    Arroz largo fino 1 kg | 2100
    Arroz doble carolina 1 kg | 2600
    Atún al natural 170 g | 2900
    Azúcar común 1 kg | 1500
    Café molido 500 g | 8900
    Caldo de verdura 12 cubos | 1600
    Choclo en lata 300 g | 1300
    Arvejas en lata 300 g | 950
    Lentejas secas 400 g | 1700
    Fideos tirabuzón 500 g | 1250
    Fideos spaghetti 500 g | 1250
    Fideos moñitos 500 g | 1250
    Harina 000 1 kg | 1050
    Harina leudante 1 kg | 1300
    Polenta instantánea 500 g | 1100
    Pan rallado 500 g | 1400
    Puré de tomate 520 g | 980
    Tomate triturado 950 g | 1900
    Mayonesa 475 g | 2600
    Ketchup 250 g | 1700
    Mostaza 250 g | 1200
    Sal fina 500 g | 800
    Vinagre de alcohol 500 ml | 900
    Yerba mate con palo 1 kg | 5200 | oferta
    Té negro 50 saquitos | 2100
    Mermelada de durazno 390 g | 2400
    Dulce de leche 400 g | 2900
    Premezcla sin TACC 1 kg | 4600`,
  Bebidas: `
    Gaseosa cola 2,25 L | 3400
    Gaseosa lima limón 2,25 L | 3300
    Gaseosa naranja 2,25 L | 3300
    Gaseosa cola sin azúcar 1,5 L | 2700
    Agua mineral sin gas 2 L | 1300
    Agua mineral con gas 2 L | 1300
    Agua saborizada pomelo 1,5 L | 1900
    Jugo en polvo naranja | 450
    Jugo de naranja 1 L | 2400
    Soda en sifón 1,5 L | 1200
    Energizante 473 ml | 2600
    Cerveza rubia lata 473 ml | 1900 | oferta
    Cerveza roja lata 473 ml | 2200
    Vino tinto malbec 750 ml | 5400
    Vino blanco dulce 750 ml | 4900
    Fernet 750 ml | 13500`,
  Lácteos: `
    Leche entera 1 L | 1700
    Leche descremada 1 L | 1700
    Leche chocolatada 1 L | 2600
    Yogur bebible frutilla 900 g | 2700
    Yogur firme vainilla 190 g | 1100
    Manteca 200 g | 2900
    Crema de leche 200 ml | 1900
    Queso untable 290 g | 3100
    Queso rallado 40 g | 1300
    Ricota 500 g | 3600
    Postre de chocolate 120 g | 1200 | agotado
    Huevos x 12 | 3800`,
  Fiambrería: `
    Jamón cocido | 14800 | kg
    Jamón crudo | 32000 | kg
    Paleta cocida | 9800 | kg
    Salame milán | 16500 | kg
    Mortadela | 8200 | kg
    Lomo ahumado | 21000 | kg
    Queso cremoso | 11200 | kg
    Queso tybo en fetas | 14500 | kg
    Queso sardo | 19800 | kg
    Queso roquefort | 18600 | kg
    Aceitunas verdes descarozadas | 9600 | kg
    Salchichas x 6 | 2100`,
  Verdulería: `
    Papa | 1200 | kg
    Batata | 1800 | kg
    Cebolla | 1300 | kg
    Tomate redondo | 2600 | kg
    Zanahoria | 1400 | kg
    Zapallo anco | 1500 | kg
    Morrón rojo | 5200 | kg
    Limón | 2200 | kg
    Banana | 2400 | kg
    Manzana roja | 3200 | kg
    Naranja para jugo | 1500 | kg
    Lechuga criolla (planta) | 1600
    Ajo (cabeza) | 700`,
  Panificados: `
    Pan lactal blanco 560 g | 3100
    Pan lactal integral 560 g | 3400
    Pan de hamburguesa x 4 | 2200
    Pan de pancho x 6 | 2100
    Tostadas clásicas 200 g | 1900
    Tapas de empanada x 12 | 1800
    Tapas de tarta x 2 | 1900
    Budín de vainilla 200 g | 2300
    Prepizza x 2 | 2700`,
  Galletitas: `
    Galletitas de agua x 3 | 1900
    Galletitas de salvado 200 g | 1500
    Galletitas dulces surtidas 400 g | 2800
    Galletitas de chocolate rellenas 118 g | 1400
    Galletitas de limón rellenas 118 g | 1300
    Bizcochos salados 200 g | 1300
    Obleas de frutilla 100 g | 1100
    Vainillas x 12 | 1500
    Magdalenas x 6 | 2100
    Galletas de arroz 100 g | 1600`,
  Golosinas: `
    Alfajor simple de chocolate | 900
    Alfajor triple | 1500 | oferta
    Alfajor de maicena | 1100
    Chocolate con leche 100 g | 3600
    Chocolate con maní 110 g | 3800
    Bombón de fruta | 600
    Caramelos masticables 150 g | 1700
    Chicles de menta | 700
    Chupetín | 350
    Gomitas frutales 80 g | 1200
    Turrón de maní | 400
    Barrita de cereal | 750
    Pastillas de menta | 800`,
  Snacks: `
    Papas fritas clásicas 145 g | 3200
    Papas fritas jamón 85 g | 2300
    Palitos salados 120 g | 1500
    Chizitos 120 g | 1900
    Maní salado 200 g | 2100
    Nachos 150 g | 2600
    Pochoclo dulce 100 g | 1400
    Mix de frutos secos 100 g | 3900`,
  Limpieza: `
    Lavandina 1 L | 1500
    Detergente limón 750 ml | 2400
    Jabón líquido para ropa 3 L | 9800 | oferta
    Jabón en polvo 800 g | 3600
    Suavizante 900 ml | 2700
    Limpiador de pisos lavanda 900 ml | 1900
    Limpiavidrios 500 ml | 2300
    Desengrasante de cocina 500 ml | 2900
    Desodorante de ambiente 360 ml | 2800
    Insecticida mata mosquitos 360 ml | 4100
    Esponja de cocina | 700
    Trapo de piso | 1300
    Rollo de cocina x 3 | 2600
    Papel higiénico x 4 | 3200
    Bolsas de residuos 45 x 60 x 30 | 1800
    Fósforos x 220 | 900
    Pilas AA x 4 | 4200`,
  Perfumería: `
    Shampoo 400 ml | 5200
    Acondicionador 400 ml | 5200
    Jabón de tocador x 3 | 2700
    Pasta dental 90 g | 2600
    Cepillo de dientes | 1900
    Desodorante en aerosol 150 ml | 3700
    Toallitas femeninas x 8 | 2100
    Pañales talle G x 30 | 16500
    Toallitas húmedas x 48 | 3100
    Algodón 75 g | 1500
    Alcohol en gel 250 ml | 2400`,
};

let codigo = 1000;

export const MARKET: Demo = {
  slug: "demo-market",
  name: "Market Don Julián (demo)",
  address: "Av. Belgrano 1540, San Miguel de Tucumán",
  whatsappE164: "+5493815550104",
  whatsappOrders: true,
  primaryColor: "#1d4ed8",
  menuStyle: "MOSTRADOR",
  deliveryEnabled: true,
  deliveryFeeCents: 150_000,
  minOrderCents: 800_000,
  acceptTransfer: true,
  transferAlias: "donjulian.market.demo",
  transferHolder: "Market Don Julián (demo)",
  showDescriptions: true,
  pendingAlertMinutes: 15,
  // De corrido toda la semana; domingo a la mañana y a la tarde noche.
  horarios: [[0, "09:00", "13:00"], [0, "18:00", "22:00"], ...[1, 2, 3, 4, 5, 6].map((d): [number, string, string] => [d, "08:00", "22:00"])],
  grupos: {},
  categorias: Object.entries(CATALOGO).map(([nombre, texto]) => ({
    nombre,
    bebida: nombre === "Bebidas",
    productos: texto
      .trim()
      .split("\n")
      .map((renglon) => {
        const [n, precio, marca] = renglon.split("|").map((x) => x.trim());
        return { n, p: Number(precio), codigo: String(++codigo), kg: marca === "kg", agotado: marca === "agotado", ...(marca === "oferta" && { t: ["oferta"] }) };
      }),
  })),
  demanda: [3, 3, 3, 3, 4, 5, 5],
  minutosEstimados: [25, 45],
};

/** Primero lo que más se pide: en el estilo Caramelo esas cuatro van como tarjeta con foto. */
const PORTADA_ADA = ["Almacén", "Bebidas", "Fiambrería", "Golosinas"];

/** Las mismas fotos en algún producto, para ver cómo queda la tarjeta. Las demás llevan el dibujo. */
const FOTOS_ADA: Record<string, string> = {
  "Fideos spaghetti 500 g": "/demos/ada/almacen.webp",
  "Gaseosa lima limón 2,25 L": "/demos/ada/bebidas.webp",
  "Salame milán": "/demos/ada/fiambreria.webp",
  "Chocolate con maní 110 g": "/demos/ada/golosinas.webp",
};

/** Demo para mostrarle a un cliente: mismo catálogo que el market, con el estilo Caramelo. Sin dirección: es inventado. */
export const ADA: Demo = {
  ...MARKET,
  slug: "demo-ada",
  name: "Supercito Ada",
  address: null,
  whatsappE164: "+5493815550105",
  primaryColor: "#c9aaf5",
  menuStyle: "CARAMELO",
  transferAlias: "supercito.ada.demo",
  transferHolder: "Supercito Ada (demo)",
  categorias: [
    ...PORTADA_ADA.map((nombre) => ({
      ...MARKET.categorias.find((c) => c.nombre === nombre)!,
      foto: `/demos/ada/${nombre.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase()}.webp`,
    })),
    ...MARKET.categorias.filter((c) => !PORTADA_ADA.includes(c.nombre)),
  ].map((c) => ({ ...c, productos: c.productos.map((p) => ({ ...p, foto: FOTOS_ADA[p.n] })) })),
};
