import "server-only";
import type { Tx } from "@/lib/bd";
import { db } from "@/lib/bd";
import { AppError } from "@/lib/errores";
import { registrarAuditoria } from "@/modulos/auditoria";
import { puede } from "@/modulos/autenticacion/permisos";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import type { NegocioId } from "@/modulos/negocio/alcance";
import { MAXIMO_STOCK, PASOS_POR_KILO, precioDeLista, precioPorPaso, type UnidadVenta } from "@/modulos/pedidos/peso";
import { cambiarMenu } from "./admin";
import type { ImportacionDatos } from "./esquemas";
import { clavePlanilla, type ProblemaFila } from "./planilla";

/**
 * Importación de productos desde una planilla. Reconoce los que ya están por código o, si no, por
 * nombre: actualiza esos, crea los que faltan y no toca los que no vienen en la lista. Con
 * `soloRevisar` calcula lo mismo sin guardar, para que el local confirme viendo qué va a pasar.
 */

/** Categoría de los productos nuevos que no traen una. */
const CATEGORIA_POR_DEFECTO = "Varios";

export type CambioPrecio = { id: string; name: string; antesCents: number; despuesCents: number; porPeso: boolean };

export type ResumenImportacion = {
  nuevos: number;
  actualizados: number;
  sinCambios: number;
  porPeso: number;
  /** Filas que traen cuánto queda. */
  conStock: number;
  categoriasNuevas: string[];
  /** Precios de lista (por kilo si va por peso). */
  preciosCambiados: CambioPrecio[];
  problemas: ProblemaFila[];
};

type ProductoNuevo = { stock: number | null; name: string; priceCents: number; saleUnit: UnidadVenta; code: string | null; description: string | null; categoria: string };
type ProductoEditado = { id: string; data: { name?: string; priceCents?: number; saleUnit?: UnidadVenta; code?: string; description?: string; stock?: number | null }; categoria: string | null };
type Plan = { resumen: ResumenImportacion; nuevos: ProductoNuevo[]; editados: ProductoEditado[] };

async function planificar(cliente: Tx | typeof db, businessId: NegocioId, filas: ImportacionDatos["filas"]): Promise<Plan> {
  const [categorias, productos] = await Promise.all([
    cliente.category.findMany({ where: { businessId, archivedAt: null }, select: { id: true, name: true } }),
    cliente.product.findMany({
      where: { businessId, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, priceCents: true, saleUnit: true, code: true, description: true, stock: true, categoryId: true, _count: { select: { optionGroups: true } } },
    }),
  ]);
  const categoriaDe = new Map(categorias.map((c) => [c.id, clavePlanilla(c.name)]));
  const existentes = new Set(categoriaDe.values());
  const porCodigo = new Map(productos.flatMap((p) => (p.code ? [[p.code, p] as const] : [])));
  const porNombre = new Map(productos.map((p) => [clavePlanilla(p.name), p]));

  const nuevos: ProductoNuevo[] = [];
  const editados: ProductoEditado[] = [];
  const resumen: ResumenImportacion = { nuevos: 0, actualizados: 0, sinCambios: 0, porPeso: 0, conStock: 0, categoriasNuevas: [], preciosCambiados: [], problemas: [] };
  const vistos = new Map<string, number>();
  const categoriasNuevas = new Map<string, string>();

  for (const f of filas) {
    const problema = (mensaje: string) => resumen.problemas.push({ fila: f.fila, mensaje });
    const nombre = clavePlanilla(f.name);
    const porNombreIgual = porNombre.get(nombre);
    // El mismo nombre con otro código es otro producto (dos marcas o tamaños cargados igual).
    const actual = (f.code && porCodigo.get(f.code)) || (porNombreIgual && (!f.code || !porNombreIgual.code) ? porNombreIgual : undefined);

    const clave = actual ? `id:${actual.id}` : f.code ? `codigo:${f.code}` : `nombre:${nombre}`;
    const repetida = vistos.get(clave);
    if (repetida !== undefined) {
      problema(`${f.name} ya está en la fila ${repetida}.`);
      continue;
    }
    vistos.set(clave, f.fila);

    const saleUnit: UnidadVenta = f.saleUnit ?? actual?.saleUnit ?? "UNIT";
    const priceCents = saleUnit === "WEIGHT" ? precioPorPaso(f.precioCents) : f.precioCents;
    if (priceCents === null) {
      problema(`El precio por kilo de ${f.name} tiene que ir en pesos enteros.`);
      continue;
    }
    if (saleUnit === "WEIGHT" && actual && actual._count.optionGroups > 0) {
      problema(`${f.name} tiene opciones, así que no puede venderse por peso.`);
      continue;
    }

    const categoria = f.category ?? (actual ? null : CATEGORIA_POR_DEFECTO);
    if (categoria && !existentes.has(clavePlanilla(categoria))) categoriasNuevas.set(clavePlanilla(categoria), categoriasNuevas.get(clavePlanilla(categoria)) ?? categoria);
    if (saleUnit === "WEIGHT") resumen.porPeso++;
    const stock = f.stock == null ? null : Math.min(MAXIMO_STOCK, Math.floor(saleUnit === "WEIGHT" ? f.stock * PASOS_POR_KILO + 1e-9 : f.stock));
    if (stock !== null) resumen.conStock++;

    if (!actual) {
      nuevos.push({ name: f.name, priceCents, saleUnit, code: f.code, description: f.description, stock, categoria: categoria! });
      continue;
    }
    const data: ProductoEditado["data"] = {
      ...(f.name !== actual.name && { name: f.name }),
      ...(priceCents !== actual.priceCents && { priceCents }),
      ...(saleUnit !== actual.saleUnit && { saleUnit }),
      ...(f.code && f.code !== actual.code && { code: f.code }),
      ...(f.description && f.description !== actual.description && { description: f.description }),
      // Si cambia cómo se vende, el número viejo ya no significa lo mismo.
      ...(stock !== null ? stock !== actual.stock && { stock } : saleUnit !== actual.saleUnit && actual.stock !== null && { stock: null }),
    };
    const otraCategoria = categoria && clavePlanilla(categoria) !== categoriaDe.get(actual.categoryId) ? categoria : null;
    if (Object.keys(data).length === 0 && !otraCategoria) {
      resumen.sinCambios++;
      continue;
    }
    if (data.priceCents !== undefined || data.saleUnit) {
      resumen.preciosCambiados.push({
        id: actual.id,
        name: f.name,
        antesCents: precioDeLista(actual.priceCents, actual.saleUnit),
        despuesCents: f.precioCents,
        porPeso: saleUnit === "WEIGHT",
      });
    }
    editados.push({ id: actual.id, data, categoria: otraCategoria });
  }

  resumen.nuevos = nuevos.length;
  resumen.actualizados = editados.length;
  resumen.categoriasNuevas = [...categoriasNuevas.values()];
  return { resumen, nuevos, editados };
}

export async function importarProductos(sesion: UsuarioSesion, { filas, soloRevisar }: ImportacionDatos): Promise<ResumenImportacion> {
  if (!puede(sesion.role, "menu.editar")) throw new AppError("FORBIDDEN", "No tenés permiso para hacer esto.");
  const { businessId } = sesion;
  if (soloRevisar) return (await planificar(db, businessId, filas)).resumen;

  return cambiarMenu(
    businessId,
    async (tx) => {
      // Se calcula de nuevo adentro: el menú pudo cambiar desde la revisión.
      const { resumen, nuevos, editados } = await planificar(tx, businessId, filas);

      const actuales = await tx.category.findMany({ where: { businessId, archivedAt: null }, select: { id: true, name: true, position: true } });
      const base = Math.max(-1, ...actuales.map((c) => c.position)) + 1;
      const creadas = resumen.categoriasNuevas.length
        ? await tx.category.createManyAndReturn({ data: resumen.categoriasNuevas.map((name, i) => ({ businessId, name, position: base + i })), select: { id: true, name: true } })
        : [];
      const idCategoria = new Map([...actuales, ...creadas].map((c) => [clavePlanilla(c.name), c.id]));

      // Lo nuevo va al final de su categoría, en el orden de la planilla.
      const ultimas = await tx.product.groupBy({ by: ["categoryId"], where: { businessId, archivedAt: null }, _max: { position: true } });
      const siguiente = new Map(ultimas.map((u) => [u.categoryId, (u._max.position ?? -1) + 1]));
      const ubicar = (categoria: string) => {
        const categoryId = idCategoria.get(clavePlanilla(categoria))!;
        const position = siguiente.get(categoryId) ?? 0;
        siguiente.set(categoryId, position + 1);
        return { categoryId, position };
      };

      for (const e of editados) {
        await tx.product.update({ where: { id: e.id }, data: { ...e.data, ...(e.categoria && ubicar(e.categoria)) } });
      }
      if (nuevos.length) await tx.product.createMany({ data: nuevos.map(({ categoria, ...p }) => ({ businessId, ...p, ...ubicar(categoria) })) });

      await registrarAuditoria(tx, {
        businessId,
        userId: sesion.userId,
        action: "menu.imported",
        entityType: "menu",
        after: { nuevos: resumen.nuevos, actualizados: resumen.actualizados, categoriasNuevas: resumen.categoriasNuevas, precios: resumen.preciosCambiados },
      });
      return resumen;
    },
    { timeout: 60_000 },
  );
}
