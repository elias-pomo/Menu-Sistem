import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/bd";
import type { UsuarioSesion } from "@/modulos/autenticacion";
import { crearProducto, editarProducto, importarProductos, type ImportacionDatos } from "@/modulos/menu";
import { precioPorPaso } from "@/modulos/pedidos/peso";
import { hayBase, sesionDe } from "./ayudantes";

/** Importación de productos y venta por peso contra la base local con el seed. */
describe.skipIf(!hayBase)("importar productos (integración)", () => {
  const CATEGORIA = "Importada test";
  let encargado: UsuarioSesion;
  let categoriaId: string;

  const fila = (n: number, extra: Partial<ImportacionDatos["filas"][number]> = {}): ImportacionDatos["filas"][number] => ({
    fila: n,
    name: `Importado ${n}`,
    precioCents: 100_000,
    category: CATEGORIA,
    code: `IMP-${n}`,
    description: null,
    saleUnit: null,
    ...extra,
  });
  const importar = (filas: ImportacionDatos["filas"], soloRevisar = false) => importarProductos(encargado, { filas, soloRevisar });
  const enCategoria = () => db.product.findMany({ where: { businessId: encargado.businessId, category: { name: CATEGORIA } }, orderBy: { position: "asc" } });

  beforeAll(async () => {
    encargado = await sesionDe("la-esquina", "MANAGER");
  });

  afterAll(async () => {
    const categorias = await db.category.findMany({ where: { name: { startsWith: CATEGORIA } }, select: { id: true } });
    const donde = { categoryId: { in: categorias.map((c) => c.id) } };
    const productos = await db.product.findMany({ where: donde, select: { id: true } });
    await db.auditLog.deleteMany({ where: { OR: [{ action: "menu.imported" }, { entityId: { in: productos.map((p) => p.id) } }] } });
    await db.product.deleteMany({ where: donde });
    await db.category.deleteMany({ where: { id: { in: categorias.map((c) => c.id) } } });
    await db.$disconnect();
  });

  it("revisar no guarda nada y anticipa lo que va a pasar", async () => {
    const r = await importar([fila(1), fila(2, { saleUnit: "WEIGHT", precioCents: 1_480_000 })], true);
    expect(r).toMatchObject({ nuevos: 2, actualizados: 0, porPeso: 1, categoriasNuevas: [CATEGORIA], problemas: [] });
    expect(await enCategoria()).toHaveLength(0);
  });

  it("crea la categoría y los productos en orden, con el precio por kilo convertido", async () => {
    await importar([fila(1), fila(2, { saleUnit: "WEIGHT", precioCents: 1_480_000 }), fila(3, { code: null })]);
    const productos = await enCategoria();
    categoriaId = productos[0].categoryId;
    expect(productos.map((p) => [p.name, p.position, p.saleUnit, p.priceCents])).toEqual([
      ["Importado 1", 0, "UNIT", 100_000],
      ["Importado 2", 1, "WEIGHT", precioPorPaso(1_480_000)],
      ["Importado 3", 2, "UNIT", 100_000],
    ]);
  });

  it("al volver a subir la lista actualiza por código o nombre, sin duplicar ni tocar lo que no viene", async () => {
    const r = await importar([
      fila(1, { name: "Importado uno", precioCents: 120_000 }),
      // Sin decir la unidad, uno por peso sigue por peso y el precio es por kilo.
      fila(2, { precioCents: 1_600_000 }),
    ]);
    expect(r).toMatchObject({ nuevos: 0, actualizados: 2, preciosCambiados: [{ antesCents: 100_000, despuesCents: 120_000 }, { antesCents: 1_480_000, despuesCents: 1_600_000, porPeso: true }] });
    const productos = await enCategoria();
    expect(productos.map((p) => [p.name, p.priceCents])).toEqual([["Importado uno", 120_000], ["Importado 2", 80_000], ["Importado 3", 100_000]]);
    expect(await importar([fila(3, { name: "IMPORTADO  3", code: "NUEVO-3" })], true)).toMatchObject({ nuevos: 0, actualizados: 1 });
    expect(await importar([fila(3, { code: null })], true)).toMatchObject({ sinCambios: 1, actualizados: 0 });
  });

  it("señala filas repetidas y productos con opciones que pasarían a venderse por peso", async () => {
    const r = await importar([fila(1), fila(9, { code: "IMP-1" }), fila(10, { name: "Milanesa napolitana", code: null, saleUnit: "WEIGHT" })], true);
    expect(r.problemas.map((p) => p.fila)).toEqual([9, 10]);
  });

  it("el personal no puede importar, y otro negocio no ve ni pisa estos productos", async () => {
    await expect(importarProductos(await sesionDe("la-esquina", "STAFF"), { filas: [fila(1)], soloRevisar: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // El mismo código en otro local es un producto nuevo de ese local.
    expect(await importarProductos(await sesionDe("don-pepe", "MANAGER"), { filas: [fila(1)], soloRevisar: true })).toMatchObject({ nuevos: 1, actualizados: 0 });
  });

  it("el código no se repite en el local y lo que va por peso no lleva opciones", async () => {
    const base = { categoryId: categoriaId, name: "A mano", description: null, priceCents: 1_000, imageUrl: null, tags: [], groupIds: [] };
    await expect(crearProducto(encargado, { ...base, code: "IMP-1" })).rejects.toMatchObject({ fields: { code: expect.stringContaining("Importado uno") } });
    const grupo = await db.optionGroup.findFirstOrThrow({ where: { businessId: encargado.businessId, archivedAt: null } });
    await expect(crearProducto(encargado, { ...base, saleUnit: "WEIGHT", groupIds: [grupo.id] })).rejects.toMatchObject({ fields: { groupIds: expect.any(String) } });
    const p = await crearProducto(encargado, { ...base, code: "A-MANO" });
    const editado = await editarProducto(encargado, p.id, { saleUnit: "WEIGHT", priceCents: 500, expectedUpdatedAt: p.updatedAt.toISOString() });
    expect(editado).toMatchObject({ saleUnit: "WEIGHT", code: "A-MANO" });
  });
});
