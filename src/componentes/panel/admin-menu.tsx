"use client";

import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, ImagePlus, Pencil, Plus, Search, Settings2, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatearPesos } from "@/lib/dinero";
import { useHidratado } from "@/componentes/use-hidratado";
import { clavePlanilla } from "@/modulos/menu/planilla";
import { escribirStock, leerStock, precioDeLista, textoPeso, type UnidadVenta } from "@/modulos/pedidos/peso";
import { STOCK_BAJO } from "@/modulos/menu/tipos";
import { ErrorApi, llamarApi } from "./api";
import { FotoProducto } from "./foto-producto";
import { SubirFoto } from "./subir-foto";

type ProductoFila = { id: string; name: string; code: string | null; priceCents: number; saleUnit: UnidadVenta; isActive: boolean; isSoldOut: boolean; stock: number | null; imageUrl: string | null; grupos: number };
type CategoriaFila = { id: string; name: string; imageUrl: string | null; isActive: boolean; products: ProductoFila[] };

/** Con más productos que esto aparece el buscador, y las categorías arrancan plegadas. */
const MUCHOS = 20;
const MAX_RESULTADOS = 50;
/** Productos que se nombran en el aviso de reposición. */
const MAX_AVISO = 8;

const textoStock = (p: ProductoFila) => (p.stock === null ? "" : p.stock === 0 ? "sin stock" : p.saleUnit === "WEIGHT" ? textoPeso(p.stock) : String(p.stock));
const quedaPoco = (p: ProductoFila) => p.stock !== null && p.stock <= STOCK_BAJO[p.saleUnit];

/** Menú en el panel (RF-030 a RF-032): agotado y visible en un toque; el resto, solo encargado o dueño. */
export function AdminMenu({ titulo, categorias, grupos, puedeEditar }: { titulo: string; categorias: CategoriaFila[]; grupos: { id: string; name: string }[]; puedeEditar: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const hidratado = useHidratado();
  const total = categorias.reduce((s, c) => s + c.products.length, 0);
  const muchos = total > MUCHOS;
  const porTerminarse = categorias.flatMap((c) => (c.isActive ? c.products.filter((p) => p.isActive && !p.isSoldOut && quedaPoco(p)) : [])).sort((a, b) => a.stock! - b.stock!);
  const [consulta, setConsulta] = useState("");
  const [conFoto, setConFoto] = useState<string | null>(null);
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set());
  const palabras = clavePlanilla(consulta).split(" ").filter(Boolean);
  const buscando = muchos && palabras.length > 0;
  const encontrados = buscando
    ? categorias.flatMap((c) =>
        c.products
          .filter((p) => {
            const texto = clavePlanilla(`${p.name} ${p.code ?? ""}`);
            return palabras.every((x) => texto.includes(x));
          })
          .map((producto) => ({ producto, categoria: c.name })),
      )
    : [];

  const alternarCategoria = (id: string) =>
    setAbiertas((s) => {
      const copia = new Set(s);
      if (!copia.delete(id)) copia.add(id);
      return copia;
    });

  /** Llama a la API y recarga los datos del servidor. */
  function accion(llamada: () => Promise<unknown>) {
    setError("");
    iniciar(async () => {
      try {
        await llamada();
        router.refresh();
      } catch (err) {
        setError(err instanceof ErrorApi ? err.message : "Ocurrió un error.");
      }
    });
  }

  const mover = (lista: string[], i: number, delta: number) => {
    const copia = [...lista];
    [copia[i], copia[i + delta]] = [copia[i + delta], copia[i]];
    return copia;
  };

  return (
    <section aria-busy={pendiente}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto titulo text-[1.9rem]">{titulo}</h1>
        {puedeEditar && (
          <>
            <Link href="/admin/menu/opciones" className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 text-sm font-medium">
              <Settings2 className="size-4" aria-hidden />
              Opciones ({grupos.length})
            </Link>
            <Link href="/admin/menu/importar" className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 text-sm font-medium">
              <Upload className="size-4" aria-hidden />
              Importar
            </Link>
            <Link href="/admin/menu/productos/nuevo" className="inline-flex h-11 items-center gap-2 rounded-full bg-acento px-4 text-sm font-semibold text-sobre-acento">
              <Plus className="size-4" aria-hidden />
              Producto
            </Link>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {porTerminarse.length > 0 && (
        <p className="mt-3 rounded-tarjeta bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>Para reponer:</strong> {porTerminarse.slice(0, MAX_AVISO).map((p) => `${p.name} (${textoStock(p)})`).join(", ")}
          {porTerminarse.length > MAX_AVISO && ` y ${porTerminarse.length - MAX_AVISO} más`}.
        </p>
      )}

      {muchos && (
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-tinta-suave" aria-hidden />
          <input
            type="search"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            aria-label="Buscar productos"
            placeholder={`Buscar entre ${total} productos`}
            autoComplete="off"
            className="h-12 w-full rounded-full border border-linea bg-superficie pl-12 pr-4"
          />
        </div>
      )}

      {buscando && (
        <section className="mt-4 rounded-tarjeta border border-linea bg-superficie" aria-label="Resultados">
          <p className="border-b border-linea px-4 py-3 text-sm text-tinta-suave" aria-live="polite">
            {encontrados.length === 0
              ? "No encontramos productos."
              : encontrados.length > MAX_RESULTADOS
                ? `${encontrados.length} productos. Se ven los primeros ${MAX_RESULTADOS}: escribí algo más para acotar.`
                : `${encontrados.length} ${encontrados.length === 1 ? "producto" : "productos"}`}
          </p>
          <ul className="divide-y divide-linea">
            {encontrados.slice(0, MAX_RESULTADOS).map(({ producto, categoria }) => (
              <FilaProducto key={producto.id} producto={producto} seccion={categoria} categoria={categoria} puedeEditar={puedeEditar} accion={accion} />
            ))}
          </ul>
        </section>
      )}

      {categorias.length === 0 && (
        <div className="mt-6 rounded-tarjeta border border-dashed border-linea p-6 text-center text-tinta-suave">
          Todavía no hay categorías. Creá la primera abajo y después cargá tu primer producto.
        </div>
      )}

      <div className={`mt-4 flex flex-col ${muchos ? "gap-3" : "gap-5"}`} hidden={buscando}>
        {categorias.map((categoria, ci) => (
          <article key={categoria.id} className="rounded-tarjeta border border-linea bg-superficie">
            <header className={`flex flex-wrap items-center gap-1 px-4 py-2 ${muchos && !abiertas.has(categoria.id) ? "" : "border-b border-linea"}`}>
              <h2 className={`titulo mr-auto py-2 text-[1.2rem] max-sm:basis-full ${muchos && !abiertas.has(categoria.id) ? "" : "max-sm:pb-0"} ${categoria.isActive ? "" : "text-tinta-suave line-through"}`}>
                {muchos ? (
                  <button type="button" onClick={() => alternarCategoria(categoria.id)} aria-expanded={abiertas.has(categoria.id)} className="flex min-h-11 w-full items-center gap-2 text-left">
                    <ChevronDown className={`size-5 shrink-0 transition-transform duration-200 ${abiertas.has(categoria.id) ? "" : "-rotate-90"}`} aria-hidden />
                    {categoria.name}
                    <span className="font-cuerpo text-sm font-normal normal-case tracking-normal text-tinta-suave">({categoria.products.length})</span>
                  </button>
                ) : (
                  categoria.name
                )}
              </h2>
              {puedeEditar && (!muchos || abiertas.has(categoria.id)) && (
                <>
                  <BotonIcono etiqueta={`Subir ${categoria.name}`} disabled={ci === 0} onClick={() => accion(() => llamarApi("POST", "/api/v1/admin/categories/reorder", { ids: mover(categorias.map((c) => c.id), ci, -1) }))}>
                    <ArrowUp className="size-4" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Bajar ${categoria.name}`}
                    disabled={ci === categorias.length - 1}
                    onClick={() => accion(() => llamarApi("POST", "/api/v1/admin/categories/reorder", { ids: mover(categorias.map((c) => c.id), ci, 1) }))}
                  >
                    <ArrowDown className="size-4" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={categoria.isActive ? `Ocultar ${categoria.name}` : `Mostrar ${categoria.name}`}
                    onClick={() => accion(() => llamarApi("PATCH", `/api/v1/admin/categories/${categoria.id}`, { isActive: !categoria.isActive }))}
                  >
                    {categoria.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Renombrar ${categoria.name}`}
                    onClick={() => {
                      const nombre = window.prompt("Nuevo nombre de la categoría", categoria.name)?.trim();
                      if (nombre && nombre !== categoria.name) accion(() => llamarApi("PATCH", `/api/v1/admin/categories/${categoria.id}`, { name: nombre }));
                    }}
                  >
                    <Pencil className="size-4" />
                  </BotonIcono>
                  <BotonIcono etiqueta={`Foto de ${categoria.name}`} onClick={() => setConFoto((id) => (id === categoria.id ? null : categoria.id))}>
                    <ImagePlus className="size-4" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Archivar ${categoria.name}`}
                    onClick={() => {
                      if (window.confirm(`¿Archivar "${categoria.name}" y sus ${categoria.products.length} productos? Dejan de verse en el menú.`)) {
                        accion(() => llamarApi("DELETE", `/api/v1/admin/categories/${categoria.id}`));
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </BotonIcono>
                </>
              )}
            </header>

            {conFoto === categoria.id && (!muchos || abiertas.has(categoria.id)) && (
              <div className="flex flex-col gap-2 border-b border-linea px-4 py-4">
                <SubirFoto url={categoria.imageUrl} onCambio={(imageUrl) => accion(() => llamarApi("PATCH", `/api/v1/admin/categories/${categoria.id}`, { imageUrl }))} />
                <p className="text-sm text-tinta-suave">Se ve en la portada del menú. Sin foto propia, se usa la del primer producto que tenga.</p>
              </div>
            )}

            {muchos && !abiertas.has(categoria.id) ? null : categoria.products.length === 0 ? (
              <p className="px-4 py-4 text-sm text-tinta-suave">Sin productos.</p>
            ) : (
              <ul className="divide-y divide-linea">
                {categoria.products.map((producto, pi) => (
                  <FilaProducto
                    key={producto.id}
                    producto={producto}
                    seccion={categoria.name}
                    puedeEditar={puedeEditar}
                    accion={accion}
                    mover={{
                      primero: pi === 0,
                      ultimo: pi === categoria.products.length - 1,
                      hacia: (delta) =>
                        accion(() => llamarApi("POST", "/api/v1/admin/products/reorder", { categoryId: categoria.id, ids: mover(categoria.products.map((p) => p.id), pi, delta) })),
                    }}
                  />
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>

      {puedeEditar && (
        <form
          method="post"
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const nombre = nuevaCategoria.trim();
            if (!nombre) return;
            accion(async () => {
              await llamarApi("POST", "/api/v1/admin/categories", { name: nombre });
              setNuevaCategoria("");
            });
          }}
        >
          <label className="sr-only" htmlFor="nueva-categoria">
            Nueva categoría
          </label>
          <input
            id="nueva-categoria"
            value={nuevaCategoria}
            onChange={(e) => setNuevaCategoria(e.target.value)}
            maxLength={60}
            placeholder="Nueva categoría"
            className="h-11 min-w-0 flex-1 rounded-full border border-linea bg-superficie px-4"
          />
          <button type="submit" disabled={pendiente || !hidratado || !nuevaCategoria.trim()} className="h-11 rounded-full border border-linea px-4 font-medium disabled:opacity-40">
            Agregar
          </button>
        </form>
      )}
    </section>
  );
}

function FilaProducto({
  producto,
  seccion,
  categoria,
  puedeEditar,
  accion,
  mover,
}: {
  producto: ProductoFila;
  /** Nombre de la categoría: elige el dibujo si no hay foto. */
  seccion: string;
  /** En los resultados de la búsqueda, para saber dónde está. */
  categoria?: string;
  puedeEditar: boolean;
  accion: (llamada: () => Promise<unknown>) => void;
  mover?: { primero: boolean; ultimo: boolean; hacia: (delta: number) => void };
}) {
  function cambiarStock() {
    const porPeso = producto.saleUnit === "WEIGHT";
    const texto = window.prompt(porPeso ? `¿Cuántos kilos quedan de ${producto.name}?` : `¿Cuántos quedan de ${producto.name}?`, escribirStock(producto.stock!, producto.saleUnit));
    if (texto === null) return;
    const stock = leerStock(texto, producto.saleUnit);
    if (stock === null) return window.alert(porPeso ? "Escribí los kilos, por ejemplo 2,5." : "Escribí un número entero, por ejemplo 12.");
    if (stock !== producto.stock) accion(() => llamarApi("PATCH", `/api/v1/admin/products/${producto.id}/availability`, { stock }));
  }

  return (
    <li className="flex flex-wrap items-center gap-2 px-4 py-2">
      <FotoProducto url={producto.imageUrl} nombre={producto.name} categoria={seccion} apagada={producto.isSoldOut || !producto.isActive} />
      <div className="min-w-40 flex-1 py-1">
        <p className={`font-medium ${producto.isActive ? "" : "text-tinta-suave"}`}>
          {producto.name}
          {!producto.isActive && <span className="ml-2 text-xs font-normal">(oculto)</span>}
        </p>
        <p className="text-sm text-tinta-suave">
          {formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
          {producto.saleUnit === "WEIGHT" && " /kg"}
          {categoria && ` · ${categoria}`}
          {producto.grupos > 0 && ` · ${producto.grupos} ${producto.grupos === 1 ? "grupo" : "grupos"} de opciones`}
          {!producto.imageUrl && " · sin foto"}
        </p>
      </div>
      {producto.stock !== null && (
        <button
          type="button"
          onClick={cambiarStock}
          aria-label={`${producto.stock === 0 ? "Sin stock" : `Stock ${textoStock(producto)}`} de ${producto.name}. Cambiar`}
          className={`h-11 rounded-full px-3 text-sm font-medium tabular-nums ${producto.stock === 0 ? "bg-red-100 text-red-800" : quedaPoco(producto) ? "bg-amber-100 text-amber-950" : "border border-linea"}`}
        >
          {producto.stock === 0 ? "Sin stock" : `Stock ${textoStock(producto)}`}
        </button>
      )}
      <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-linea px-3 text-sm">
        <input
          type="checkbox"
          checked={producto.isSoldOut}
          onChange={() => accion(() => llamarApi("PATCH", `/api/v1/admin/products/${producto.id}/availability`, { isSoldOut: !producto.isSoldOut }))}
          className="size-5 accent-red-700"
        />
        Agotado
      </label>
      <BotonIcono
        etiqueta={producto.isActive ? `Ocultar ${producto.name}` : `Mostrar ${producto.name}`}
        onClick={() => accion(() => llamarApi("PATCH", `/api/v1/admin/products/${producto.id}/availability`, { isActive: !producto.isActive }))}
      >
        {producto.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </BotonIcono>
      {puedeEditar && mover && (
        <>
          <BotonIcono etiqueta={`Subir ${producto.name}`} disabled={mover.primero} onClick={() => mover.hacia(-1)}>
            <ArrowUp className="size-4" />
          </BotonIcono>
          <BotonIcono etiqueta={`Bajar ${producto.name}`} disabled={mover.ultimo} onClick={() => mover.hacia(1)}>
            <ArrowDown className="size-4" />
          </BotonIcono>
        </>
      )}
      {puedeEditar && (
        <Link
          href={`/admin/menu/productos/${producto.id}`}
          aria-label={`Editar ${producto.name}`}
          className="grid size-11 place-items-center rounded-full text-tinta-suave hover:bg-realce"
        >
          <Pencil className="size-4" aria-hidden />
        </Link>
      )}
    </li>
  );
}

function BotonIcono({ etiqueta, onClick, disabled, children }: { etiqueta: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} onClick={onClick} disabled={disabled} className="grid size-11 place-items-center rounded-full text-tinta-suave hover:bg-realce disabled:opacity-25">
      {children}
    </button>
  );
}
