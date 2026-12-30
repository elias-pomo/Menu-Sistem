import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { db } from "@/lib/bd";
import { ubicacionDe } from "@/lib/ubicacion";
import { MENSAJE_SUSPENDIDO } from "@/modulos/negocio/horarios";
import { MAXIMO_POR_UNIDAD } from "@/modulos/pedidos/peso";
import type { MenuPublico } from "./tipos";

/**
 * Menú público de un negocio (RF-001 a RF-003). Se cachea con una etiqueta por negocio y vida corta:
 * cualquier cambio de menú, precio o disponibilidad llama a `revalidateTag(etiquetaMenu(slug))`.
 * La caché nunca decide un precio: el pedido se valida siempre con datos frescos.
 */

export const etiquetaMenu = (slug: string) => `menu:${slug}`;

/** El próximo que abra el menú lo ve actualizado. */
export const invalidarMenu = (slug: string) => revalidateTag(etiquetaMenu(slug), { expire: 0 });

export async function obtenerMenuPublico(slug: string): Promise<MenuPublico | null> {
  "use cache";
  cacheTag(etiquetaMenu(slug));
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const negocio = await db.business.findUnique({
    where: { slug },
    include: {
      openingHours: { orderBy: [{ weekday: "asc" }, { opensMin: "asc" }] },
      deliveryZones: { orderBy: { position: "asc" }, select: { id: true, name: true, feeCents: true } },
      coupons: { where: { isActive: true, archivedAt: null }, take: 1, select: { id: true } },
      repairServices: {
        where: { isActive: true, archivedAt: null },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, description: true, priceCents: true },
      },
      categories: {
        where: { isActive: true, archivedAt: null },
        orderBy: { position: "asc" },
        include: {
          products: {
            where: { isActive: true, archivedAt: null },
            orderBy: { position: "asc" },
            include: {
              optionGroups: {
                where: { group: { archivedAt: null } },
                orderBy: { position: "asc" },
                include: { group: { include: { options: { where: { archivedAt: null }, orderBy: { position: "asc" } } } } },
              },
            },
          },
        },
      },
    },
  });
  if (!negocio) return null;

  return {
    business: {
      slug: negocio.slug,
      name: negocio.name,
      address: negocio.address,
      location: ubicacionDe(negocio.latitude, negocio.longitude),
      logoUrl: negocio.logoUrl,
      primaryColor: negocio.primaryColor,
      whatsappE164: negocio.whatsappE164,
      whatsappOrders: negocio.whatsappOrders && !!negocio.whatsappE164,
      // Suspendido desde la plataforma: se ve como una pausa, sin decir por qué.
      acceptingOrders: negocio.acceptingOrders && !negocio.suspendedAt,
      pauseMessage: negocio.suspendedAt ? MENSAJE_SUSPENDIDO : negocio.pauseMessage,
      deliveryEnabled: negocio.deliveryEnabled,
      deliveryFeeCents: negocio.deliveryFeeCents,
      deliveryZones: negocio.deliveryEnabled ? negocio.deliveryZones : [],
      minOrderCents: negocio.minOrderCents,
      acceptCash: negocio.acceptCash,
      acceptTransfer: negocio.acceptTransfer,
      showPhotos: negocio.showPhotos,
      showDescriptions: negocio.showDescriptions,
      menuStyle: negocio.menuStyle,
      menuVersion: negocio.menuVersion,
      hasCoupons: negocio.coupons.length > 0,
      diagnosisFeeCents: negocio.diagnosisFeeCents,
      repairWarrantyDays: negocio.repairWarrantyDays,
      timezone: negocio.timezone,
      openingHours: negocio.openingHours.map(({ weekday, opensMin, closesMin }) => ({ weekday, opensMin, closesMin })),
    },
    repairs: negocio.repairsEnabled ? negocio.repairServices : null,
    categories: negocio.categories
      .filter((c) => c.products.length > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        imageUrl: negocio.showPhotos ? (c.imageUrl ?? c.products.find((p) => p.imageUrl)?.imageUrl ?? null) : null,
        products: c.products.map((p) => ({
          id: p.id,
          name: p.name,
          description: negocio.showDescriptions ? p.description : null,
          priceCents: p.priceCents,
          saleUnit: p.saleUnit,
          code: p.code,
          imageUrl: negocio.showPhotos ? p.imageUrl : null,
          tags: p.tags,
          isSoldOut: p.isSoldOut || p.stock === 0,
          stock: p.stock === null ? null : Math.min(p.stock, MAXIMO_POR_UNIDAD[p.saleUnit]),
          groups: p.optionGroups.map(({ group }) => ({
            id: group.id,
            name: group.name,
            kind: group.kind,
            minSelect: group.minSelect,
            maxSelect: group.maxSelect,
            options: group.options.map((o) => ({
              id: o.id,
              name: o.name,
              priceDeltaCents: group.kind === "REMOVE" ? 0 : o.priceDeltaCents,
              isAvailable: o.isAvailable,
            })),
          })),
        })),
      })),
  };
}
