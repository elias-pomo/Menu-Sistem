"use client";

import { ChevronRight, Minus, Plus, Search, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatearPesos } from "@/lib/dinero";
import { maximoDe, type CategoriaPublica, type ProductoPublico } from "@/modulos/menu/tipos";
import { precioDeLista, textoPeso } from "@/modulos/pedidos/peso";
import type { EstiloMenu } from "@/modulos/menu/estilos";
import { buscarProductos, crearIndice } from "./buscar";
import { PortadaCaramelo } from "./caramelo";
import { llegoAlStock, Quedan } from "./quedan";
import { TarjetaCaramelo } from "./tarjeta-caramelo";
import { useAparicion } from "./use-aparicion";

/** Productos que se dibujan por tanda: con cientos de tarjetas juntas, un celular común se traba. */
const TANDA = 24;

type Props = {
  estilo: EstiloMenu;
  categorias: CategoriaPublica[];
  aceptaPedidos: boolean;
  /** Cantidad en el carrito por producto (en pasos de 50 g si va por peso). */
  cantidades: ReadonlyMap<string, number>;
  /** Abre la hoja (opciones o peso) o agrega uno. */
  onElegir: (producto: ProductoPublico) => void;
  onCambiar: (producto: ProductoPublico, cantidad: number) => void;
};

// La góndola abierta va en el hash: el botón "atrás" del celular vuelve a las góndolas, no sale del local.
const oyentes = new Set<() => void>();
function suscribirHash(oyente: () => void) {
  oyentes.add(oyente);
  window.addEventListener("popstate", oyente);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("popstate", oyente);
  };
}
function abrirGondola(id: string | null) {
  const { pathname, search } = window.location;
  window.history.pushState(null, "", `${pathname}${search}${id ? `#cat-${id}` : ""}`);
  oyentes.forEach((o) => o());
}

/** Menú como catálogo (minimarkets): góndolas, buscador y contador en cada producto. */
export function Catalogo({ estilo, categorias, aceptaPedidos, cantidades, onElegir: elegir, onCambiar: cambiar }: Props) {
  // Funciones estables para las tarjetas con memo: siempre llaman a la última versión.
  const acciones = useRef({ elegir, cambiar });
  useEffect(() => {
    acciones.current = { elegir, cambiar };
  });
  const onElegir = useCallback((p: ProductoPublico) => acciones.current.elegir(p), []);
  const onCambiar = useCallback((p: ProductoPublico, n: number) => acciones.current.cambiar(p, n), []);
  const [consulta, setConsulta] = useState("");
  const hash = useSyncExternalStore(
    suscribirHash,
    () => window.location.hash,
    () => "",
  );
  const barra = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  const indice = useMemo(() => crearIndice(categorias), [categorias]);
  const resultados = useMemo(() => buscarProductos(indice, consulta), [indice, consulta]);

  const buscando = consulta.trim().length > 0;
  const gondola = categorias.find((c) => hash === `#cat-${c.id}`) ?? null;

  /** Deja la barra arriba, para ver los productos desde el primero. */
  function irArriba() {
    const el = barra.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  }
  function elegirGondola(id: string | null) {
    setConsulta("");
    if ((gondola?.id ?? null) !== id) abrirGondola(id);
    irArriba();
  }

  // El chip de la góndola abierta queda a la vista.
  useEffect(() => {
    const ul = chips.current;
    const activo = ul?.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    if (ul && activo) ul.scrollTo({ left: activo.offsetLeft - 20, behavior: "smooth" });
  }, [gondola?.id]);

  const categoriaDe = useMemo(() => new Map(categorias.flatMap((c) => c.products.map((p) => [p.id, c.name] as const))), [categorias]);
  const productos = (lista: ProductoPublico[], clave: string) => (
    <ListaProductos key={clave} estilo={estilo} categoriaDe={categoriaDe} lista={lista} aceptaPedidos={aceptaPedidos} cantidades={cantidades} onElegir={onElegir} onCambiar={onCambiar} />
  );

  return (
    <>
      <div ref={barra} aria-hidden />
      <div className="sticky top-0 z-10 border-b border-linea bg-lienzo/95 backdrop-blur-xl caramelo:bg-lienzo">
        <div className="mx-auto max-w-4xl pb-2 pt-3">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              // "Buscar" del teclado: lo cierra para ver los resultados.
              (document.activeElement as HTMLElement | null)?.blur();
            }}
            className="relative px-5"
          >
            <Search className="pointer-events-none absolute left-9 top-1/2 size-5 -translate-y-1/2 text-tinta-suave" aria-hidden />
            <input
              type="search"
              value={consulta}
              onChange={(e) => {
                setConsulta(e.target.value);
                irArriba();
              }}
              aria-label="Buscar productos"
              placeholder="Buscar productos"
              enterKeyHint="search"
              autoComplete="off"
              className="h-12 w-full rounded-full border border-linea bg-superficie pl-12 pr-12 text-tinta outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-tinta-suave focus:border-acento focus:ring-4 focus:ring-acento/15 mantel:rounded-tarjeta [&::-webkit-search-cancel-button]:hidden"
            />
            {buscando && (
              <button type="button" onClick={() => setConsulta("")} aria-label="Borrar búsqueda" className="absolute right-5 top-0.5 grid size-11 place-items-center rounded-full text-tinta-suave hover:text-tinta">
                <X className="size-5" aria-hidden />
              </button>
            )}
          </form>
          <nav aria-label="Categorías" className="mt-2">
            <ul ref={chips} className="relative flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[{ id: null, name: "Todas" }, ...categorias].map((c) => {
                const activa = !buscando && (gondola?.id ?? null) === c.id;
                return (
                  <li key={c.id ?? "todas"} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => elegirGondola(c.id)}
                      aria-current={activa ? "true" : undefined}
                      className={`presionable h-11 whitespace-nowrap rounded-full px-4 text-[15px] font-medium mantel:rounded-tarjeta ${
                        activa ? "bg-tinta text-lienzo caramelo:bg-acento caramelo:text-sobre-acento" : "text-tinta-suave hover:bg-realce hover:text-tinta"
                      }`}
                    >
                      {c.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-5 pt-5">
        <p className="sr-only" aria-live="polite">
          {buscando ? `${resultados.length} ${resultados.length === 1 ? "resultado" : "resultados"}` : ""}
        </p>
        {buscando ? (
          resultados.length > 0 ? (
            <section aria-label={`Resultados para ${consulta.trim()}`}>
              <Titulo texto={`“${consulta.trim()}”`} cantidad={resultados.length} />
              {productos(resultados, `busqueda-${consulta}`)}
            </section>
          ) : (
            <div className="py-16 text-center">
              <p className="titulo text-[1.5rem] nocturno:text-[1.8rem] mantel:italic">No encontramos “{consulta.trim()}”</p>
              <p className="mt-2 text-tinta-suave">Probá con otra palabra o mirá las categorías.</p>
              <button type="button" onClick={() => elegirGondola(null)} className="presionable mt-5 h-12 rounded-full border border-linea bg-superficie px-6 font-medium mantel:rounded-tarjeta">
                Ver categorías
              </button>
            </div>
          )
        ) : gondola ? (
          <section aria-labelledby="titulo-gondola">
            <Titulo id="titulo-gondola" texto={gondola.name} cantidad={gondola.products.length} />
            {productos(gondola.products, gondola.id)}
          </section>
        ) : estilo === "CARAMELO" ? (
          <>
            <PortadaCaramelo categorias={categorias} onElegir={elegirGondola} />
            <CatalogoCompleto estilo={estilo} categorias={categorias} categoriaDe={categoriaDe} aceptaPedidos={aceptaPedidos} cantidades={cantidades} onElegir={onElegir} onCambiar={onCambiar} />
          </>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {categorias.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => elegirGondola(c.id)}
                  className="presionable flex w-full items-center gap-4 rounded-tarjeta border border-linea bg-superficie p-4 text-left hover:border-tinta/25"
                >
                  <MuestraCategoria categoria={c} />
                  <span className="min-w-0 flex-1">
                    <span className="titulo block text-[1.35rem] nocturno:text-[1.6rem]">{c.name}</span>
                    {/* Una muestra de lo que hay adentro ayuda más que un número solo. */}
                    <span className="mt-1 block truncate text-[14px] text-tinta-suave">
                      {c.products
                        .slice(0, 3)
                        .map((p) => p.name)
                        .join(", ")}
                    </span>
                  </span>
                  <span className="text-[14px] tabular-nums text-tinta-suave">
                    {c.products.length}
                    <span className="sr-only"> productos</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-tinta-suave" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

function Titulo({ id, texto, cantidad }: { id?: string; texto: string; cantidad: number }) {
  return (
    <div className="mb-4 flex items-baseline gap-3 caramelo:motion-safe:animate-[entrar-suave_360ms_var(--ease-salida)_both]">
      <h2 id={id} className="titulo min-w-0 text-[1.75rem] nocturno:text-[2.1rem] mantel:italic">
        {texto}
      </h2>
      <span className="ml-auto shrink-0 text-[14px] tabular-nums text-tinta-suave">
        {cantidad} {cantidad === 1 ? "producto" : "productos"}
      </span>
    </div>
  );
}

/** Foto de la categoría; si no tiene, no ocupa lugar. */
function MuestraCategoria({ categoria }: { categoria: CategoriaPublica }) {
  const foto = categoria.imageUrl;
  return foto ? <Image src={foto} alt="" width={56} height={56} className="size-14 shrink-0 rounded-[calc(var(--m-radio)-0.25rem)] object-cover" /> : null;
}

type PropsLista = Omit<Props, "categorias"> & { categoriaDe: ReadonlyMap<string, string> };

/** Dibuja de a tandas: la siguiente entra antes de llegar al final. */
function useTandas(total: number) {
  const [visibles, setVisibles] = useState(TANDA);
  const final = useRef<HTMLButtonElement>(null);
  const faltan = total - visibles;

  // La tanda siguiente se dibuja antes de llegar al final; el botón queda por si el observador no anda.
  useEffect(() => {
    const el = final.current;
    if (!el) return;
    const observador = new IntersectionObserver(([e]) => e.isIntersecting && setVisibles((v) => v + TANDA), { rootMargin: "600px" });
    observador.observe(el);
    return () => observador.disconnect();
  }, [visibles, faltan]);

  const verMas = faltan > 0 && (
    <button ref={final} type="button" onClick={() => setVisibles((v) => v + TANDA)} className="mt-5 h-12 w-full rounded-full border border-linea font-medium mantel:rounded-tarjeta">
      Ver {faltan} más
    </button>
  );
  return { visibles, verMas };
}

function ListaProductos({ lista, ...resto }: PropsLista & { lista: ProductoPublico[] }) {
  const { visibles, verMas } = useTandas(lista.length);
  return (
    <>
      <Grilla lista={lista.slice(0, visibles)} {...resto} />
      {verMas}
    </>
  );
}

/** Todos los productos, sección por sección, debajo de la portada. */
function CatalogoCompleto({ categorias, ...resto }: PropsLista & { categorias: CategoriaPublica[] }) {
  const { visibles, verMas } = useTandas(categorias.reduce((s, c) => s + c.products.length, 0));
  // Cuántos productos hay antes de cada sección: las que todavía no tocan no se dibujan.
  const antes = categorias.map((_, i) => categorias.slice(0, i).reduce((s, c) => s + c.products.length, 0));
  return (
    <div className="mt-12 flex flex-col gap-11">
      {categorias.map(
        (c, i) =>
          antes[i] < visibles && (
            <section key={c.id} aria-labelledby={`seccion-${c.id}`}>
              <Titulo id={`seccion-${c.id}`} texto={c.name} cantidad={c.products.length} />
              <Grilla lista={c.products.slice(0, visibles - antes[i])} {...resto} />
            </section>
          ),
      )}
      {verMas}
    </div>
  );
}

function Grilla({ estilo, lista, categoriaDe, aceptaPedidos, cantidades, onElegir, onCambiar }: PropsLista & { lista: ProductoPublico[] }) {
  const caramelo = estilo === "CARAMELO";
  const ul = useAparicion<HTMLUListElement>(caramelo, lista.length);
  return (
    <ul ref={ul} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {lista.map((p, i) =>
        caramelo ? (
          <TarjetaCaramelo key={p.id} producto={p} categoria={categoriaDe.get(p.id) ?? ""} indice={i} aceptaPedidos={aceptaPedidos} cantidad={cantidades.get(p.id) ?? 0} onElegir={onElegir} onCambiar={onCambiar} />
        ) : (
          <TarjetaCatalogo key={p.id} producto={p} aceptaPedidos={aceptaPedidos} cantidad={cantidades.get(p.id) ?? 0} onElegir={() => onElegir(p)} onCambiar={(n) => onCambiar(p, n)} />
        ),
      )}
    </ul>
  );
}

function TarjetaCatalogo({
  producto,
  aceptaPedidos,
  cantidad,
  onElegir,
  onCambiar,
}: {
  producto: ProductoPublico;
  aceptaPedidos: boolean;
  cantidad: number;
  onElegir: () => void;
  onCambiar: (cantidad: number) => void;
}) {
  const porPeso = producto.saleUnit === "WEIGHT";
  const conHoja = porPeso || producto.groups.length > 0;
  // Con todo lo que queda en el carrito, el "+" se apaga pero se puede restar.
  const pedible = aceptaPedidos && !producto.isSoldOut;
  const boton = "presionable grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento mantel:rounded-tarjeta";

  return (
    <li className={`flex flex-col rounded-tarjeta border bg-superficie p-3 transition-colors duration-200 ${cantidad > 0 && pedible ? "border-acento" : "border-linea"}`}>
      {producto.imageUrl && (
        <Image src={producto.imageUrl} alt="" width={200} height={200} className={`mb-2.5 aspect-square w-full rounded-[calc(var(--m-radio)-0.375rem)] bg-white object-contain ${producto.isSoldOut ? "grayscale" : ""}`} />
      )}
      <h3 className={`text-balance break-words text-[15px] font-medium leading-snug ${producto.isSoldOut ? "text-tinta-suave" : "text-tinta"}`}>{producto.name}</h3>
      {producto.tags.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-1">
          {producto.tags.map((t) => (
            <span key={t} className="rounded-full bg-realce px-2 py-0.5 text-[12px] font-medium text-tinta first-letter:uppercase">
              {t}
            </span>
          ))}
        </p>
      )}
      {producto.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-tinta-suave">{producto.description}</p>}
      <div className="mt-auto pt-2.5">
        <p className={`text-[17px] font-semibold tabular-nums ${producto.isSoldOut ? "text-tinta-suave line-through decoration-1" : "text-tinta"}`}>
          {formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
          {porPeso && <span className="text-[13px] font-medium text-tinta-suave"> /kg</span>}
        </p>
        <Quedan producto={producto} cantidad={cantidad} className="mt-0.5 block" />
        {producto.isSoldOut ? (
          <p className="flex h-11 items-center text-[14px] text-tinta-suave">Agotado</p>
        ) : (
          pedible && (
            <div className="mt-1.5 flex h-11 items-center justify-between">
              {cantidad > 0 && !conHoja ? (
                <>
                  <button type="button" onClick={() => onCambiar(cantidad - 1)} aria-label={`Restar uno de ${producto.name}`} className={`${boton} border border-linea bg-superficie text-tinta`}>
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <span className="text-[17px] font-semibold tabular-nums" aria-live="polite">
                    {cantidad}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCambiar(cantidad + 1)}
                    disabled={cantidad >= maximoDe(producto)}
                    aria-label={`Sumar uno de ${producto.name}`}
                    className={`${boton} bg-acento text-sobre-acento disabled:opacity-40`}
                  >
                    <Plus className="size-4" strokeWidth={2.25} aria-hidden />
                  </button>
                </>
              ) : (
                <>
                  <span className="text-[14px] font-medium text-tinta-suave">{cantidad > 0 ? `${porPeso ? textoPeso(cantidad) : cantidad} en el carrito` : ""}</span>
                  <button type="button" onClick={onElegir} disabled={llegoAlStock(producto, cantidad)} aria-label={`Agregar ${producto.name}`} className={`${boton} bg-acento text-sobre-acento disabled:opacity-40`}>
                    <Plus className="size-5" strokeWidth={2.25} aria-hidden />
                  </button>
                </>
              )}
            </div>
          )
        )}
      </div>
    </li>
  );
}
