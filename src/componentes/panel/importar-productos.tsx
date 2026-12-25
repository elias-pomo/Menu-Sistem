"use client";

import { ArrowLeft, Download, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos } from "@/lib/dinero";
import type { ResumenImportacion } from "@/modulos/menu/importacion";
import { armarCsv, COLUMNAS_PLANILLA, leerTabla, leerTextoSeparado, type FilaImportada, type ProblemaFila } from "@/modulos/menu/planilla";
import { precioDeLista, type UnidadVenta } from "@/modulos/pedidos/peso";
import { ErrorApi, llamarApi } from "./api";
import { ErrorArchivo, leerArchivo } from "./leer-archivo";

type ProductoExportado = { code: string | null; name: string; category: string; priceCents: number; saleUnit: UnidadVenta; description: string | null };
type Revision = { filas: FilaImportada[]; resumen: ResumenImportacion; problemas: ProblemaFila[] };

const EJEMPLO = [
  ["7790000000017", "Gaseosa cola 2,25 L", "Bebidas", "3200", "Unidad", ""],
  ["7790000000024", "Lavandina 1 L", "Limpieza", "1500", "Unidad", "", "24"],
  ["", "Jamón cocido", "Fiambrería", "14800", "Peso", "Cortado en el momento", "3,5"],
];

function descargar(nombre: string, tabla: string[][]) {
  const url = URL.createObjectURL(new Blob([armarCsv(tabla)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

/** Importar productos: elegir o pegar la planilla, revisar qué va a cambiar y confirmar. */
export function ImportarProductos({ catalogo }: { catalogo: ProductoExportado[] }) {
  const router = useRouter();
  const hidratado = useHidratado();
  const [pegado, setPegado] = useState("");
  const [revision, setRevision] = useState<Revision | null>(null);
  const [listo, setListo] = useState<ResumenImportacion | null>(null);
  const [error, setError] = useState("");
  const [trabajando, setTrabajando] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  /** Corre un paso mostrando "trabajando" y el error, si lo hay. */
  async function paso(accion: () => Promise<void>) {
    setTrabajando(true);
    setError("");
    try {
      await accion();
    } catch (err) {
      setError(err instanceof ErrorApi || err instanceof ErrorArchivo ? err.message : "Ocurrió un error. Probá de nuevo.");
    } finally {
      setTrabajando(false);
    }
  }

  const revisar = (leer: () => Promise<string[][]>) =>
    paso(async () => {
      setListo(null);
      const lectura = leerTabla(await leer());
      if (!lectura.ok) return setError(lectura.mensaje);
      if (lectura.filas.length === 0) return setError(`Ninguna fila se pudo leer. Fila ${lectura.problemas[0].fila}: ${lectura.problemas[0].mensaje}`);
      const { resumen } = await llamarApi<{ resumen: ResumenImportacion }>("POST", "/api/v1/admin/products/import", { soloRevisar: true, filas: lectura.filas });
      setRevision({ filas: lectura.filas, resumen, problemas: [...lectura.problemas, ...resumen.problemas].sort((a, b) => a.fila - b.fila) });
    });

  const importar = () =>
    paso(async () => {
      if (!revision) return;
      const { resumen } = await llamarApi<{ resumen: ResumenImportacion }>("POST", "/api/v1/admin/products/import", { soloRevisar: false, filas: revision.filas });
      setListo(resumen);
      setRevision(null);
      setPegado("");
      router.refresh();
    });

  const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-linea bg-superficie px-4 text-sm font-medium disabled:opacity-50";
  const principal = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-acento px-6 font-semibold text-sobre-acento disabled:opacity-50";

  return (
    <section className="flex flex-col gap-5" aria-busy={trabajando}>
      <div className="flex items-center gap-2">
        <Link href="/admin/menu" aria-label="Volver al menú" className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-realce">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="titulo text-[1.9rem]">Importar productos</h1>
      </div>

      {error && (
        <p role="alert" className="rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {listo && (
        <div role="status" className="rounded-tarjeta bg-emerald-50 px-4 py-4 text-emerald-950">
          <p className="font-semibold">Importación lista</p>
          <p className="mt-1 text-sm">
            {listo.nuevos} nuevos, {listo.actualizados} actualizados, {listo.sinCambios} sin cambios. El menú ya los muestra.
          </p>
          <Link href="/admin/menu" className="mt-3 inline-flex h-11 items-center rounded-full bg-tinta px-5 text-sm font-semibold text-lienzo">
            Ver productos
          </Link>
        </div>
      )}

      {revision ? (
        <Revisar revision={revision} trabajando={trabajando} onImportar={importar} onVolver={() => setRevision(null)} />
      ) : (
        <>
          <div className="rounded-tarjeta border border-linea bg-superficie p-5">
            <h2 className="titulo text-[1.2rem]">Subí tu lista</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Excel (.xlsx) o CSV, con títulos en la primera fila. Hacen falta <strong>Producto</strong> y <strong>Precio</strong>; también leemos Código, Categoría, Se vende (unidad o
              peso), Descripción y Stock. Antes de guardar te mostramos qué va a cambiar.
            </p>
            <input
              ref={archivo}
              id="archivo-productos"
              type="file"
              accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Planilla de productos"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0];
                // Se limpia para poder elegir el mismo archivo después de corregirlo.
                e.target.value = "";
                if (f) revisar(() => leerArchivo(f));
              }}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={trabajando || !hidratado} onClick={() => archivo.current?.click()} className={principal}>
                <FileSpreadsheet className="size-5" aria-hidden />
                {trabajando ? "Leyendo…" : "Elegir archivo"}
              </button>
              <button type="button" disabled={!hidratado} onClick={() => descargar("plantilla-productos.csv", [[...COLUMNAS_PLANILLA, "Stock"], ...EJEMPLO])} className={`${boton} h-12`}>
                <Download className="size-4" aria-hidden />
                Plantilla de ejemplo
              </button>
            </div>
          </div>

          <div className="rounded-tarjeta border border-linea bg-superficie p-5">
            <label htmlFor="pegar-productos" className="font-semibold">
              O pegala desde Excel
            </label>
            <p className="mt-1 text-sm text-tinta-suave">Seleccioná las celdas con los títulos, copialas y pegalas acá.</p>
            <textarea
              id="pegar-productos"
              value={pegado}
              onChange={(e) => setPegado(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder={"Producto\tCategoría\tPrecio"}
              className="mt-3 w-full rounded-tarjeta border border-linea bg-superficie px-4 py-3 font-mono"
            />
            <button type="button" disabled={trabajando || !pegado.trim()} onClick={() => revisar(async () => leerTextoSeparado(pegado))} className={`${boton} mt-2`}>
              Revisar lo pegado
            </button>
          </div>

          {catalogo.length > 0 && (
            <div className="rounded-tarjeta border border-linea bg-superficie p-5">
              <h2 className="titulo text-[1.2rem]">Actualizar precios</h2>
              <p className="mt-1 text-sm text-tinta-suave">Descargá tu catálogo, cambiá los precios en Excel y volvé a subirlo acá. Lo que no esté en la planilla queda como está. El stock no se descarga: si lo querés actualizar, agregá una columna Stock.</p>
              <button
                type="button"
                disabled={!hidratado}
                onClick={() =>
                  descargar("catalogo.csv", [
                    COLUMNAS_PLANILLA,
                    ...catalogo.map((p) => [
                      p.code ?? "",
                      p.name,
                      p.category,
                      String(precioDeLista(p.priceCents, p.saleUnit) / 100).replace(".", ","),
                      p.saleUnit === "WEIGHT" ? "Peso" : "Unidad",
                      p.description ?? "",
                    ]),
                  ])
                }
                className={`${boton} mt-3`}
              >
                <Download className="size-4" aria-hidden />
                Descargar catálogo ({catalogo.length})
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Revisar({ revision, trabajando, onImportar, onVolver }: { revision: Revision; trabajando: boolean; onImportar: () => void; onVolver: () => void }) {
  const { resumen: r, problemas } = revision;
  const total = r.nuevos + r.actualizados;
  return (
    <div className="rounded-tarjeta border border-linea bg-superficie p-5">
      <h2 className="titulo text-[1.35rem]">Revisá antes de guardar</h2>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Nuevos", r.nuevos],
          ["Se actualizan", r.actualizados],
          ["Sin cambios", r.sinCambios],
        ].map(([titulo, valor]) => (
          <div key={titulo} className="rounded-tarjeta bg-realce px-2 py-3">
            <dt className="text-sm text-tinta-suave">{titulo}</dt>
            <dd className="text-2xl font-bold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      {(r.categoriasNuevas.length > 0 || r.porPeso > 0 || r.conStock > 0) && (
        <p className="mt-4 text-sm">
          {r.categoriasNuevas.length > 0 && (
            <>
              <strong>Categorías que se crean:</strong> {r.categoriasNuevas.join(", ")}.{" "}
            </>
          )}
          {r.porPeso > 0 && <>{r.porPeso === 1 ? "Uno se vende" : `${r.porPeso} se venden`} por peso. </>}
          {r.conStock > 0 && <>{r.conStock === 1 ? "Uno trae" : `${r.conStock} traen`} stock: va a reemplazar el que tengas cargado.</>}
        </p>
      )}

      {r.preciosCambiados.length > 0 && (
        <details className="mt-4 rounded-tarjeta border border-linea">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">Precios que cambian ({r.preciosCambiados.length})</summary>
          <ul className="max-h-72 divide-y divide-linea overflow-y-auto border-t border-linea px-4 text-sm">
            {r.preciosCambiados.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2">
                <span>{c.name}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-tinta-suave">{formatearPesos(c.antesCents)} →</span> <strong>{formatearPesos(c.despuesCents)}</strong>
                  {c.porPeso && " /kg"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {problemas.length > 0 && (
        <details open className="mt-4 rounded-tarjeta border border-amber-300 bg-amber-50">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium text-amber-950">
            {problemas.length === 1 ? "1 fila no se importa" : `${problemas.length} filas no se importan`}
          </summary>
          <ul className="max-h-60 overflow-y-auto border-t border-amber-200 px-4 py-2 text-sm text-amber-950">
            {problemas.map((p, i) => (
              <li key={i} className="py-1">
                <strong>Fila {p.fila}:</strong> {p.mensaje}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onImportar} disabled={trabajando || total === 0} className="h-12 flex-1 rounded-full bg-acento px-6 font-semibold text-sobre-acento disabled:opacity-50">
          {trabajando ? "Guardando…" : total === 0 ? "No hay nada para guardar" : `Importar ${total} ${total === 1 ? "producto" : "productos"}`}
        </button>
        <button type="button" onClick={onVolver} disabled={trabajando} className="h-12 rounded-full border border-linea px-5 font-medium">
          Cancelar
        </button>
      </div>
    </div>
  );
}
