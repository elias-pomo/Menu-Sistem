import { calcularPedido, LIMITES_PEDIDO, type CambioMenu } from "@/modulos/pedidos/calculo";
import { MAXIMO_POR_UNIDAD, textoPeso, unidadesDe } from "@/modulos/pedidos/peso";
import { productosParaCalculo, type MenuPublico, type ProductoPublico } from "@/modulos/menu/tipos";

/**
 * Carrito del cliente (RF-006, RF-007). Vive en el dispositivo y guarda la versión del menú con que
 * se armó. Los importes de acá son solo para mostrar: el servidor recalcula todo al confirmar.
 */

export type ItemCarrito = {
  /** Producto + opciones + nota: dos ítems iguales se suman en una sola línea. */
  key: string;
  productId: string;
  quantity: number;
  optionIds: string[];
  note: string | null;
  /** Precio por unidad (base + opciones) que vio el cliente al agregarlo. */
  unitCents: number;
};

export type Carrito = { menuVersion: number; items: ItemCarrito[] };

export const CARRITO_VACIO: Carrito = { menuVersion: 0, items: [] };

export function claveItem(productId: string, optionIds: readonly string[], note: string | null): string {
  return [productId, [...optionIds].sort().join(","), note?.trim() ?? ""].join("|");
}

/** Tope de una línea: el de cómo se vende o lo que queda, descontando las otras líneas del mismo producto. */
export function maximoParaItem(carrito: Carrito, producto: ProductoPublico, key: string | null): number {
  const enOtras = carrito.items.reduce((s, i) => (i.productId === producto.id && i.key !== key ? s + i.quantity : s), 0);
  return Math.max(0, Math.min(MAXIMO_POR_UNIDAD[producto.saleUnit], (producto.stock ?? Infinity) - enOtras));
}

/** Agrega un ítem; si ya hay uno igual, suma la cantidad (hasta el tope de cómo se vende). */
export function agregarItem(carrito: Carrito, item: Omit<ItemCarrito, "key">, menuVersion: number, maximo: number = MAXIMO_POR_UNIDAD.UNIT): Carrito {
  const key = claveItem(item.productId, item.optionIds, item.note);
  const existente = carrito.items.find((i) => i.key === key);
  if (maximo < 1) return carrito;
  const items = existente
    ? carrito.items.map((i) =>
        i.key === key ? { ...i, quantity: Math.min(maximo, i.quantity + item.quantity), unitCents: item.unitCents } : i,
      )
    : [...carrito.items, { ...item, key, quantity: Math.min(maximo, item.quantity) }];
  return { menuVersion, items: items.slice(0, LIMITES_PEDIDO.maxItems) };
}

export function cambiarCantidad(carrito: Carrito, key: string, quantity: number, maximo: number = MAXIMO_POR_UNIDAD.UNIT): Carrito {
  if (quantity < LIMITES_PEDIDO.minQuantity) return quitarItem(carrito, key);
  const cantidad = Math.min(maximo, Math.floor(quantity));
  return { ...carrito, items: carrito.items.map((i) => (i.key === key ? { ...i, quantity: cantidad } : i)) };
}

export function quitarItem(carrito: Carrito, key: string): Carrito {
  return { ...carrito, items: carrito.items.filter((i) => i.key !== key) };
}

export function reemplazarItem(carrito: Carrito, key: string, nuevo: Omit<ItemCarrito, "key">, menuVersion: number, maximo?: number): Carrito {
  return agregarItem(quitarItem(carrito, key), nuevo, menuVersion, maximo);
}

export type LineaCarrito =
  | {
      estado: "ok";
      item: ItemCarrito;
      producto: ProductoPublico;
      unitCents: number;
      lineCents: number;
      /** "Doble · Sin cebolla" */
      detalle: string;
      precioCambio: boolean;
      /** Lo máximo que se puede pedir en esta línea; menos que la cantidad si quedó menos stock. */
      maximo: number;
      /** "Quedan 3" cuando se pidió más de lo que hay. */
      excede: string | null;
    }
  | { estado: "no_disponible"; item: ItemCarrito; producto: ProductoPublico | null; motivo: string };

const MOTIVO: Record<CambioMenu["change"], string> = {
  UNAVAILABLE: "Ya no está disponible.",
  SOLD_OUT: "Se agotó.",
  STOCK: "No queda esa cantidad.",
  OPTION_UNAVAILABLE: "Una de las opciones elegidas ya no está disponible.",
  PRICE: "Cambió el precio.",
};

/** Revisa cada ítem contra el menú actual con el mismo cálculo que usa el servidor. */
export function evaluarCarrito(menu: MenuPublico, carrito: Carrito) {
  const productos = productosParaCalculo(menu);
  const publicos = new Map(menu.categories.flatMap((c) => c.products.map((p) => [p.id, p] as const)));
  // Para evaluar línea por línea no importan la entrega, el pago ni el mínimo.
  const permisivo = { deliveryEnabled: true, deliveryFeeCents: 0, minOrderCents: 0, acceptCash: true, acceptTransfer: true };

  // Dos líneas del mismo producto comparten el stock: la segunda ve lo que dejó la primera.
  const tomado = new Map<string, number>();

  const lineas: LineaCarrito[] = carrito.items.map((item) => {
    const producto = publicos.get(item.productId) ?? null;
    const r = calcularPedido(
      { fulfillment: "PICKUP", paymentMethod: "CASH", items: [{ ...item, expectedUnitCents: undefined }] },
      productos,
      permisivo,
    );
    if (!r.ok) {
      const motivo = r.code === "MENU_CHANGED" ? MOTIVO[r.details[0].change] : "Revisá las opciones de este producto.";
      return { estado: "no_disponible", item, producto, motivo };
    }
    const maximo = Math.min(MAXIMO_POR_UNIDAD[producto!.saleUnit], (producto!.stock ?? Infinity) - (tomado.get(item.productId) ?? 0));
    if (maximo < 1) return { estado: "no_disponible", item, producto, motivo: "No queda más: ya está todo en tu carrito." };
    tomado.set(item.productId, (tomado.get(item.productId) ?? 0) + Math.min(item.quantity, maximo));
    const [linea] = r.lines;
    const unitCents = linea.unitPriceCents + linea.optionsTotalCents;
    return {
      estado: "ok",
      item,
      producto: producto!,
      unitCents,
      lineCents: linea.lineTotalCents,
      detalle: linea.options.map((o) => o.optionName).join(" · "),
      precioCambio: unitCents !== item.unitCents,
      maximo,
      excede: item.quantity > maximo ? (producto!.saleUnit === "WEIGHT" ? `Quedan ${textoPeso(maximo)}` : maximo === 1 ? "Queda 1" : `Quedan ${maximo}`) : null,
    };
  });

  const subtotalCents = lineas.reduce((s, l) => s + (l.estado === "ok" ? l.lineCents : 0), 0);
  const unidades = lineas.reduce((s, l) => s + (l.estado === "ok" ? unidadesDe(l.item.quantity, l.producto.saleUnit) : 0), 0);
  const faltanteMinimoCents = Math.max(0, menu.business.minOrderCents - subtotalCents);
  return {
    lineas,
    subtotalCents,
    unidades,
    faltanteMinimoCents,
    hayProblemas: lineas.some((l) => l.estado !== "ok" || l.precioCambio || l.excede),
  };
}

/** Acepta los precios actuales y baja las cantidades a lo que queda. */
export function aceptarPreciosActuales(carrito: Carrito, lineas: LineaCarrito[], menuVersion: number): Carrito {
  const vigentes = new Map(lineas.flatMap((l) => (l.estado === "ok" ? [[l.item.key, l] as const] : [])));
  return {
    menuVersion,
    items: carrito.items.flatMap((i) => {
      const linea = vigentes.get(i.key);
      return linea ? [{ ...i, unitCents: linea.unitCents, quantity: Math.min(i.quantity, linea.maximo) }] : [];
    }),
  };
}

/** Lee un carrito guardado; ante cualquier dato raro, carrito vacío. */
export function leerCarrito(texto: string | null): Carrito {
  if (!texto) return CARRITO_VACIO;
  try {
    const datos = JSON.parse(texto) as Partial<Carrito>;
    if (!Array.isArray(datos.items) || typeof datos.menuVersion !== "number") return CARRITO_VACIO;
    const items = datos.items.filter(
      (i): i is ItemCarrito =>
        !!i &&
        typeof i.productId === "string" &&
        Number.isInteger(i.quantity) &&
        Array.isArray(i.optionIds) &&
        i.optionIds.every((o) => typeof o === "string") &&
        typeof i.unitCents === "number",
    );
    return {
      menuVersion: datos.menuVersion,
      items: items.map((i) => ({ ...i, note: typeof i.note === "string" ? i.note : null, key: claveItem(i.productId, i.optionIds, i.note) })),
    };
  } catch {
    return CARRITO_VACIO;
  }
}
