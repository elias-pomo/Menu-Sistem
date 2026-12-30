import type { Ubicacion } from "@/lib/ubicacion";
import type { EstiloMenu } from "./estilos";
import type { ProductoMenu, TipoGrupo } from "@/modulos/pedidos/calculo";
import type { ZonaEnvio } from "@/modulos/pedidos/envio";
import { MAXIMO_POR_UNIDAD, textoPeso, type UnidadVenta } from "@/modulos/pedidos/peso";

/**
 * Menú público tal como lo recibe el navegador. Solo datos que se pueden mostrar a cualquiera: sin
 * IDs de negocio, sin productos archivados ni categorías inactivas. Archivo puro (lo usa el cliente).
 */

export type OpcionPublica = { id: string; name: string; priceDeltaCents: number; isAvailable: boolean };

export type GrupoPublico = {
  id: string;
  name: string;
  kind: TipoGrupo;
  minSelect: number;
  maxSelect: number;
  options: OpcionPublica[];
};

export type ProductoPublico = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  /** WEIGHT: `priceCents` es el precio de 50 g (ver pedidos/peso.ts). */
  saleUnit: UnidadVenta;
  /** Código de barras o interno: se puede buscar por él. */
  code: string | null;
  imageUrl: string | null;
  tags: string[];
  isSoldOut: boolean;
  /** Lo que queda, sin pasar del tope por ítem (el número real es del local). Null = no se controla. */
  stock: number | null;
  groups: GrupoPublico[];
};

/** Lo máximo que se puede pedir: el tope de cómo se vende o lo que queda. */
export const maximoDe = (p: Pick<ProductoPublico, "stock" | "saleUnit">) => Math.min(MAXIMO_POR_UNIDAD[p.saleUnit], p.stock ?? Infinity);

/** Desde acá se avisa que queda poco: 5 unidades, o 1 kg (20 pasos de 50 g). */
export const STOCK_BAJO: Record<UnidadVenta, number> = { UNIT: 5, WEIGHT: 20 };

/** "Quedan 3", "Queda 1" o "Quedan 750 g"; null si hay de sobra o no se controla. */
export function textoQuedan(p: Pick<ProductoPublico, "stock" | "saleUnit" | "isSoldOut">): string | null {
  if (p.isSoldOut || p.stock === null || p.stock > STOCK_BAJO[p.saleUnit]) return null;
  if (p.saleUnit === "WEIGHT") return `Quedan ${textoPeso(p.stock)}`;
  return p.stock === 1 ? "Queda 1" : `Quedan ${p.stock}`;
}

export type CategoriaPublica = {
  id: string;
  name: string;
  /** Foto de portada: la propia de la categoría o la del primer producto que tenga. */
  imageUrl: string | null;
  products: ProductoPublico[];
};

export type NegocioPublico = {
  slug: string;
  name: string;
  address: string | null;
  /** Punto del local en el mapa. Sin él no se ofrece marcar la casa. */
  location: Ubicacion | null;
  logoUrl: string | null;
  primaryColor: string;
  whatsappE164: string | null;
  /** Al confirmar se abre WhatsApp con el pedido escrito para el local. */
  whatsappOrders: boolean;
  acceptingOrders: boolean;
  pauseMessage: string | null;
  deliveryEnabled: boolean;
  deliveryFeeCents: number;
  /** Barrios con su costo. Vacío = costo fijo (`deliveryFeeCents`). */
  deliveryZones: ZonaEnvio[];
  minOrderCents: number;
  acceptCash: boolean;
  acceptTransfer: boolean;
  showPhotos: boolean;
  showDescriptions: boolean;
  menuStyle: EstiloMenu;
  menuVersion: number;
  /** El local tiene algún cupón activo: se muestra el campo al confirmar. */
  hasCoupons: boolean;
  /** Servicio técnico: costo del diagnóstico y días de garantía (0 = no se informa). */
  diagnosisFeeCents: number;
  repairWarrantyDays: number;
  timezone: string;
  openingHours: { weekday: number; opensMin: number; closesMin: number }[];
};

/** Trabajo del servicio técnico, con precio fijo. */
export type TrabajoPublico = { id: string; name: string; description: string | null; priceCents: number };

export type MenuPublico = {
  business: NegocioPublico;
  categories: CategoriaPublica[];
  /** Trabajos del servicio técnico, o null si el local no repara. */
  repairs: TrabajoPublico[] | null;
};

/** Productos del menú público en el formato del módulo de cálculo (todos los que se ven son pedibles). */
export function productosParaCalculo(menu: MenuPublico): Map<string, ProductoMenu> {
  return new Map(
    menu.categories.flatMap((categoria) =>
      categoria.products.map((p): [string, ProductoMenu] => [
        p.id,
        {
          id: p.id,
          name: p.name,
          categoryName: categoria.name,
          priceCents: p.priceCents,
          saleUnit: p.saleUnit,
          isOrderable: true,
          isSoldOut: p.isSoldOut,
          groups: p.groups,
        },
      ]),
    ),
  );
}
