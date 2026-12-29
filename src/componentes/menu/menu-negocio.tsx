"use client";

import { Bike, Check, Croissant, MapPin, Pizza, Plus, Smartphone, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Children, createElement, useEffect, useRef, useState } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { EstiloMenu } from "@/modulos/menu/estilos";
import type { CategoriaPublica, MenuPublico, NegocioPublico, ProductoPublico } from "@/modulos/menu/tipos";
import { textoEnvio } from "@/modulos/pedidos/envio";
import { precioDeLista } from "@/modulos/pedidos/peso";
import { MINIMO_CATALOGO } from "./buscar";
import { agregarItem, cambiarCantidad, claveItem, evaluarCarrito, maximoParaItem, type Carrito } from "./carrito";
import { BarraCaramelo } from "./barra-caramelo";
import { HeroCaramelo } from "./caramelo";
import { Catalogo } from "./catalogo";
import { EstadoApertura, useApertura } from "./estado-apertura";
import { HojaProducto } from "./hoja-producto";
import { HeroBanco } from "./banco";
import { HeroBarra } from "./barra";
import { EntradaTaller } from "./entrada-taller";
import { HeroHorno } from "./horno";
import { iconoProducto } from "./icono-producto";
import { MarcoMenu } from "./marco";
import { origenDe, saltarAlCarrito, useMontoContado } from "./movimiento";
import { NavCategorias } from "./nav-categorias";
import { HeroPlancha } from "./plancha";
import { HojaMenu } from "./portada";
import { portadaDe } from "./logo-cartel";
import { Precarga } from "./precarga";
import { FranjaVereda, HeroVereda, tonoVereda } from "./vereda";
import { llegoAlStock, Quedan } from "./quedan";
import { RepetirPedido } from "./repetir-pedido";
import { nombreDeLista } from "./textos";
import { useCarrito } from "./use-carrito";

/** "Promos", "Promociones", "Combos y promos". */
const esDePromos = (categoria: string) => /\bpromo/i.test(categoria);

/** "Desde" si alguna opción suma al precio base. */
function tieneAdicionales(producto: ProductoPublico) {
  return producto.groups.some((g) => g.kind === "CHOICE" && g.options.some((o) => o.priceDeltaCents > 0));
}

/** Los precios a la vista de una elección obligatoria y corta (simple, doble y triple; para 1, 2 o 3). */
function variantes(producto: ProductoPublico) {
  if (producto.saleUnit === "WEIGHT") return null;
  const grupo = producto.groups.find((g) => g.kind === "CHOICE" && g.minSelect === 1 && g.maxSelect === 1 && g.options.some((o) => o.priceDeltaCents > 0));
  const opciones = grupo?.options.filter((o) => o.isAvailable) ?? [];
  return opciones.length >= 2 && opciones.length <= 3 ? opciones.map((o) => ({ id: o.id, name: o.name, cents: producto.priceCents + o.priceDeltaCents })) : null;
}

/**
 * Contador de la tarjeta del catálogo: cambia el ítem sin nota. Si el producto solo está con notas,
 * toca el último de esos.
 */
function cambiarEnCatalogo(carrito: Carrito, producto: ProductoPublico, total: number): Carrito {
  const delProducto = carrito.items.filter((i) => i.productId === producto.id);
  const item = delProducto.find((i) => i.key === claveItem(producto.id, [], null)) ?? delProducto.at(-1);
  if (!item) return carrito;
  const enOtros = delProducto.reduce((s, i) => s + i.quantity, 0) - item.quantity;
  return cambiarCantidad(carrito, item.key, total - enOtros, maximoParaItem(carrito, producto, item.key));
}

/** Página del menú (RF-001 a RF-003): encabezado, categorías, productos y barra del carrito. */
export function MenuNegocio({ menu }: { menu: MenuPublico }) {
  const { business: negocio } = menu;
  const estilo = negocio.menuStyle;
  const lista = nombreDeLista(menu);
  const [carrito, guardar] = useCarrito(negocio.slug);
  const [abierto, setAbierto] = useState<ProductoPublico | null>(null);
  const [origen, setOrigen] = useState<DOMRect | null>(null);
  const [aviso, setAviso] = useState("");
  const [recien, setRecien] = useState<string | null>(null);
  const temporizador = useRef<number | undefined>(undefined);
  const apertura = useApertura(negocio);
  // Mientras no se sabe la hora (servidor y primera hidratación), el menú se muestra en lectura.
  const aceptaPedidos = apertura?.abierto === true;
  const resumen = evaluarCarrito(menu, carrito);
  const conPortada = estilo === "PLANCHA" && !!portadaDe(negocio.slug);
  const esCatalogo = menu.categories.reduce((s, c) => s + c.products.length, 0) > MINIMO_CATALOGO;
  const subtotal = useMontoContado(resumen.subtotalCents);
  const cantidades = new Map<string, number>();
  for (const i of carrito.items) cantidades.set(i.productId, (cantidades.get(i.productId) ?? 0) + i.quantity);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  /** El "+" pasa a tilde un momento: confirma el toque sin abrir nada. */
  function marcarAgregado(producto: ProductoPublico) {
    setAviso(`${producto.name} agregado al carrito`);
    setRecien(producto.id);
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setRecien(null), 1100);
  }

  function agregarDirecto(producto: ProductoPublico) {
    guardar((c) =>
      agregarItem(c, { productId: producto.id, quantity: 1, optionIds: [], note: null, unitCents: producto.priceCents }, negocio.menuVersion, maximoParaItem(c, producto, claveItem(producto.id, [], null))),
    );
    marcarAgregado(producto);
  }

  /** Con opciones o por peso se abre la hoja; si no, un toque lo agrega. */
  const elegir = (producto: ProductoPublico) => (producto.groups.length || producto.saleUnit === "WEIGHT" ? setAbierto(producto) : agregarDirecto(producto));

  /** En Plancha la foto acompaña el toque: crece hasta la hoja y, al agregar, salta al carrito. */
  function tocar(producto: ProductoPublico, boton: Element) {
    if (estilo === "PLANCHA") {
      const desde = origenDe(boton);
      setOrigen(desde);
      if (!producto.groups.length && producto.saleUnit !== "WEIGHT") saltarAlCarrito(desde, boton.closest("li")?.querySelector("img") ?? null, negocio.primaryColor);
    }
    elegir(producto);
  }

  const contenido = (
    <>
      {menu.repairs && <EntradaTaller slug={negocio.slug} trabajos={menu.repairs} sobreHero={estilo === "BANCO"} />}

      {apertura && !apertura.abierto && (
        <div className="mx-auto max-w-2xl px-5 pb-5">
          <p className="rounded-tarjeta border border-linea bg-superficie px-4 py-3 text-[15px] text-tinta mantel:text-center">
            {apertura.motivo === "PAUSADO" && negocio.pauseMessage ? negocio.pauseMessage : `Ahora no estamos tomando pedidos. Podés mirar el ${lista}${menu.repairs && apertura.motivo === "FUERA_DE_HORARIO" ? " y pedir una reparación" : ""}.`}
          </p>
        </div>
      )}

      {aceptaPedidos && <RepetirPedido menu={menu} guardar={guardar} className="mx-auto max-w-2xl px-5 pb-5" />}

      {esCatalogo ? (
        <Catalogo
          estilo={estilo}
          categorias={menu.categories}
          aceptaPedidos={aceptaPedidos}
          cantidades={cantidades}
          onElegir={elegir}
          onCambiar={(producto, cantidad) => guardar((c) => cambiarEnCatalogo(c, producto, cantidad))}
        />
      ) : (
        <>
          {menu.categories.length > 1 && <NavCategorias categorias={menu.categories} estilo={estilo} />}

          <main className="mx-auto max-w-2xl px-5">
            {menu.categories.length === 0 && <p className="py-16 text-center text-tinta-suave">El {lista} se está cargando. Volvé en un rato.</p>}
            {menu.categories.map((categoria, indice) => (
              <Seccion key={categoria.id} categoria={categoria} indice={indice} estilo={estilo}>
                {categoria.products.map((producto, i) => (
                  <TarjetaProducto
                    key={producto.id}
                    producto={producto}
                    categoria={categoria.name}
                    primero={i === 0}
                    estilo={estilo}
                    aceptaPedidos={aceptaPedidos}
                    recien={recien === producto.id}
                    cantidad={cantidades.get(producto.id) ?? 0}
                    onElegir={(boton) => tocar(producto, boton)}
                  />
                ))}
              </Seccion>
            ))}
          </main>
        </>
      )}
    </>
  );

  return (
    <MarcoMenu estilo={estilo} color={negocio.primaryColor} slug={negocio.slug} className={conPortada ? "" : "pb-32"}>
      {estilo === "PLANCHA" && <Precarga slug={negocio.slug} />}
      {estilo === "CARAMELO" ? <HeroCaramelo negocio={negocio} /> : estilo === "PLANCHA" ? <HeroPlancha negocio={negocio} /> : estilo === "BANCO" ? <HeroBanco negocio={negocio} repara={!!menu.repairs} /> : estilo === "HORNO" ? <HeroHorno negocio={negocio} /> : estilo === "BARRA" ? <HeroBarra negocio={negocio} /> : estilo === "VEREDA" ? <HeroVereda negocio={negocio} categorias={menu.categories} /> : <Encabezado negocio={negocio} />}

      {conPortada ? <HojaMenu slug={negocio.slug}>{contenido}</HojaMenu> : contenido}

      <p className="sr-only" aria-live="polite">
        {aviso}
      </p>

      {resumen.unidades > 0 && estilo === "CARAMELO" && <BarraCaramelo menu={menu} resumen={resumen} />}
      {resumen.unidades > 0 && estilo !== "CARAMELO" && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href={`/${negocio.slug}/carrito`}
            className="presionable pointer-events-auto mx-auto flex h-16 max-w-xl items-center gap-3 rounded-full bg-acento pl-2.5 pr-6 text-sobre-acento shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)] transition-[transform,opacity] duration-500 ease-hoja mantel:rounded-tarjeta starting:translate-y-[120%] starting:opacity-0"
          >
            <span
              key={resumen.unidades}
              className="grid size-11 place-items-center rounded-full bg-sobre-acento/15 text-[15px] font-semibold tabular-nums motion-safe:animate-[latido_320ms_var(--ease-salida)] mantel:rounded-[0.25rem]"
            >
              {resumen.unidades}
            </span>
            <span className="flex flex-1 flex-col leading-tight">
              <span className="font-semibold">Ver carrito</span>
              <span className="text-[13px]">
                {resumen.unidades} {resumen.unidades === 1 ? "producto" : "productos"}
              </span>
            </span>
            <span className="text-[17px] font-semibold tabular-nums">{formatearPesos(subtotal)}</span>
          </Link>
        </div>
      )}

      <HojaProducto
        menu={menu}
        producto={abierto}
        origen={origen}
        enCarrito={abierto ? (cantidades.get(abierto.id) ?? 0) : 0}
        onCerrar={() => setAbierto(null)}
        onConfirmar={(item) => {
          if (!abierto) return;
          const foto = estilo === "PLANCHA" ? document.querySelector<HTMLImageElement>("dialog[open] header img") : null;
          if (foto) saltarAlCarrito(foto.getBoundingClientRect(), foto, negocio.primaryColor);
          guardar((c) => agregarItem(c, item, negocio.menuVersion, maximoParaItem(c, abierto, claveItem(item.productId, item.optionIds, item.note))));
          marcarAgregado(abierto);
        }}
      />
    </MarcoMenu>
  );
}

function Encabezado({ negocio }: { negocio: NegocioPublico }) {
  const estilo = negocio.menuStyle;
  const entrega = negocio.deliveryEnabled
    ? `${textoEnvio(negocio)}${negocio.minOrderCents ? ` · Mínimo ${formatearPesos(negocio.minOrderCents)}` : ""}`
    : `Solo retiro en el local${negocio.minOrderCents ? ` · Mínimo ${formatearPesos(negocio.minOrderCents)}` : ""}`;

  return (
    <header className="mx-auto max-w-2xl px-5 pb-7 pt-[max(2.25rem,env(safe-area-inset-top))] mantel:pt-[max(3rem,env(safe-area-inset-top))] mantel:text-center">
      <div className="flex items-end gap-4 mantel:flex-col mantel:items-center mantel:gap-5">
        {negocio.logoUrl ? (
          <Image
            src={negocio.logoUrl}
            alt=""
            width={64}
            height={64}
            preload
            className="size-16 shrink-0 rounded-tarjeta object-cover ring-1 ring-linea mostrador:rounded-full"
          />
        ) : (
          estilo !== "MANTEL" && (
            <span
              aria-hidden
              className="titulo grid size-16 shrink-0 place-items-center rounded-tarjeta bg-acento text-[2rem] text-sobre-acento mostrador:rounded-full"
            >
              {negocio.name.charAt(0)}
            </span>
          )
        )}
        <h1 className="titulo min-w-0 text-[2.5rem] nocturno:text-[3.25rem] mantel:text-[2.75rem] mantel:italic mostrador:text-[2.35rem]">{negocio.name}</h1>
      </div>

      {estilo === "MANTEL" && (
        <div aria-hidden className="mx-auto mt-5 flex w-40 items-center gap-3 text-tinta-suave">
          <span className="h-px flex-1 bg-linea" />
          <span className="size-1.5 rotate-45 bg-current" />
          <span className="h-px flex-1 bg-linea" />
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2 text-[15px] text-tinta-suave mantel:items-center">
        <EstadoApertura negocio={negocio} />
        <span className="inline-flex items-center gap-2">
          {negocio.deliveryEnabled ? <Bike className="size-4 shrink-0" aria-hidden /> : <Store className="size-4 shrink-0" aria-hidden />}
          {entrega}
        </span>
        {negocio.address && (
          <span className="inline-flex items-center gap-2">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{negocio.address}</span>
          </span>
        )}
      </div>
    </header>
  );
}

function Seccion({ categoria, indice, estilo, children }: { categoria: CategoriaPublica; indice: number; estilo: EstiloMenu; children: React.ReactNode }) {
  const lista = {
    NOCTURNO: "flex flex-col divide-y divide-linea border-y border-linea",
    MANTEL: "flex flex-col gap-1",
    MOSTRADOR: "grid grid-cols-2 gap-3 sm:grid-cols-3",
    CARAMELO: "grid grid-cols-2 gap-3 sm:grid-cols-3",
    PLANCHA: "flex flex-col gap-3",
    BANCO: "grid grid-cols-2 gap-3 sm:grid-cols-3",
    HORNO: "flex flex-col gap-3",
    BARRA: "grid grid-cols-2 gap-3 sm:grid-cols-3",
    VEREDA: "divide-y divide-linea overflow-hidden rounded-b-tarjeta border border-t-0 border-linea bg-superficie",
  }[estilo];
  // Las promos de Plancha: la primera destacada y el resto en una fila que se desliza con el dedo.
  const [destacada, ...otras] = estilo === "PLANCHA" && esDePromos(categoria.name) ? Children.toArray(children) : [];

  return (
    <section
      id={`cat-${categoria.id}`}
      aria-labelledby={`titulo-${categoria.id}`}
      // Las primeras secciones entran escalonadas; las de abajo ya están cuando se llega.
      style={{ animationDelay: `${Math.min(indice, 4) * 60}ms`, ...(estilo === "VEREDA" && tonoVereda(indice)) }}
      className="scroll-mt-20 pt-10 motion-safe:animate-[entrar-suave_520ms_var(--ease-salida)_both] first:pt-6"
    >
      {estilo === "MANTEL" ? (
        <div className="mb-5 flex items-center gap-4">
          <span aria-hidden className="h-px flex-1 bg-linea" />
          <h2 id={`titulo-${categoria.id}`} className="titulo text-center text-[1.75rem] italic">
            {categoria.name}
          </h2>
          <span aria-hidden className="h-px flex-1 bg-linea" />
        </div>
      ) : estilo === "VEREDA" ? (
        <FranjaVereda categoria={categoria} idTitulo={`titulo-${categoria.id}`} />
      ) : (
        <div className="mb-4 flex items-baseline gap-3">
          {estilo === "NOCTURNO" && (
            <span aria-hidden className="text-[13px] font-semibold tabular-nums tracking-[0.12em] text-tinta-suave">
              {String(indice + 1).padStart(2, "0")}
            </span>
          )}
          <h2 id={`titulo-${categoria.id}`} className="titulo text-[1.75rem] nocturno:text-[2.25rem] plancha:text-[1.9rem]">
            {categoria.name}
          </h2>
          <span className="ml-auto text-[13px] tabular-nums text-tinta-suave">{categoria.products.length}</span>
        </div>
      )}
      {destacada ? (
        <>
          <ul>{destacada}</ul>
          {otras.length > 0 && <ul className="-mx-5 mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">{otras}</ul>}
        </>
      ) : (
        <ul className={lista}>{children}</ul>
      )}
    </section>
  );
}

function Etiquetas({ tags, estilo }: { tags: string[]; estilo: EstiloMenu }) {
  if (!tags.length) return null;
  const clase = {
    NOCTURNO: "rounded-sm border border-linea px-1.5 py-px text-[11px] font-semibold uppercase tracking-[0.08em] text-tinta-suave",
    MANTEL: "text-[13px] italic text-tinta-suave",
    MOSTRADOR: "rounded-full bg-realce px-2 py-0.5 text-[12px] font-medium text-tinta",
    CARAMELO: "rounded-full bg-realce px-2 py-0.5 text-[12px] font-medium text-tinta",
    // El único neón fuera del cartel: lo nuevo se prende.
    PLANCHA: "rounded-full border border-(--neon) px-2 py-px text-[12px] font-semibold text-(--neon-claro) shadow-[0_0_10px_-1px_var(--neon),inset_0_0_6px_-1px_var(--neon)]",
    BANCO: "rounded-[0.35rem] bg-realce px-2 py-0.5 text-[13px] font-semibold text-tinta",
    HORNO: "rounded-full bg-[#e3efdc] px-2 py-0.5 text-[13px] font-semibold text-[#27531f]",
    BARRA: "rounded-full bg-realce px-2 py-0.5 text-[13px] font-semibold text-tinta",
    VEREDA: "rounded-[0.3rem] bg-realce px-2 py-0.5 text-[13px] font-medium text-tinta",
  }[estilo];
  return (
    <span className="flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <span key={t} className={clase}>
          {t}
        </span>
      ))}
    </span>
  );
}

function TarjetaProducto({
  producto,
  categoria,
  primero,
  estilo,
  aceptaPedidos,
  recien,
  cantidad,
  onElegir,
}: {
  producto: ProductoPublico;
  categoria: string;
  primero: boolean;
  estilo: EstiloMenu;
  aceptaPedidos: boolean;
  recien: boolean;
  /** En el carrito, para no pasarse de lo que queda. */
  cantidad: number;
  onElegir: (boton: Element) => void;
}) {
  const pedible = aceptaPedidos && !producto.isSoldOut && !llegoAlStock(producto, cantidad);
  const quedan = <Quedan producto={producto} cantidad={cantidad} />;
  const enGrilla = estilo === "MOSTRADOR" || estilo === "CARAMELO" || estilo === "BANCO" || estilo === "BARRA";
  const precio = (
    <span className={`tabular-nums ${producto.isSoldOut ? "text-tinta-suave line-through decoration-1" : "text-tinta"}`}>
      {tieneAdicionales(producto) && <span className="text-tinta-suave">desde </span>}
      {formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
      {producto.saleUnit === "WEIGHT" && <span className="text-tinta-suave"> /kg</span>}
    </span>
  );
  const agotado = (
    <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-tinta-suave nocturno:text-[11px] mantel:normal-case mantel:italic mantel:tracking-normal">
      Agotado
    </span>
  );
  const foto = producto.imageUrl && (
    // Vercel la achica al tamaño en pantalla: la foto original puede tener hasta 1600 px.
    <Image
      src={producto.imageUrl}
      alt=""
      width={enGrilla ? 240 : 88}
      height={enGrilla ? 240 : 88}
      className={
        enGrilla
          ? "aspect-square w-full rounded-[calc(var(--m-radio)-0.375rem)] object-cover"
          : "size-[5.5rem] shrink-0 rounded-tarjeta object-cover"
      }
    />
  );
  // El botón es el "+", pero su área cubre toda la tarjeta (after:inset-0): el nombre accesible queda
  // corto ("Agregar X") y el texto de la tarjeta se sigue leyendo como texto.
  const boton = pedible && (
    <button
      type="button"
      onClick={(e) => onElegir(e.currentTarget)}
      aria-label={`Agregar ${producto.name}`}
      className={`relative grid size-11 shrink-0 place-items-center transition-colors after:absolute after:-inset-[999px] after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento ${
        estilo === "MANTEL" ? "rounded-full border border-linea bg-superficie text-tinta" : estilo === "NOCTURNO" || estilo === "PLANCHA" ? "rounded-[0.6rem] bg-acento text-sobre-acento" : "rounded-full bg-acento text-sobre-acento"
      }`}
    >
      <Plus aria-hidden strokeWidth={2.25} className={`absolute size-5 transition-[transform,opacity,filter] duration-200 ease-salida ${recien ? "scale-50 opacity-0 blur-[2px]" : ""}`} />
      <Check aria-hidden strokeWidth={2.5} className={`absolute size-5 transition-[transform,opacity,filter] duration-200 ease-salida ${recien ? "" : "scale-50 opacity-0 blur-[2px]"}`} />
    </button>
  );

  // Contenedor común: recorta el área del botón y responde al toque como una sola pieza.
  const tarjeta = `relative overflow-hidden transition-[transform,background-color] duration-150 ease-salida ${pedible ? "has-[button:active]:scale-[0.985]" : ""}`;

  if (enGrilla) {
    return (
      <li className={`${tarjeta} flex flex-col gap-3 rounded-tarjeta border border-linea bg-superficie p-3 pb-3.5 ${pedible ? "hover:border-tinta/25" : ""}`}>
        {foto ||
          ((estilo === "BANCO" || estilo === "BARRA") && (
            <span aria-hidden className="grid aspect-[4/3] w-full place-items-center rounded-[calc(var(--m-radio)-0.375rem)] bg-realce text-[#1f6288] barra:text-[#8a4a20]">
              {createElement(iconoProducto(producto.name, categoria, estilo === "BARRA" ? Croissant : Smartphone), { className: "size-11", strokeWidth: 1.4 })}
            </span>
          ))}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-0.5">
          <h3 className="text-[15px] font-semibold leading-snug text-tinta">{producto.name}</h3>
          <Etiquetas tags={producto.tags} estilo={estilo} />
          {producto.description && <p className="line-clamp-2 text-[13px] leading-snug text-tinta-suave">{producto.description}</p>}
          {quedan}
        </div>
        <div className="flex items-end justify-between gap-2 px-0.5">
          <span className="flex flex-col text-[15px] font-semibold leading-tight">
            {tieneAdicionales(producto) && <span className="text-[12px] font-medium text-tinta-suave">desde</span>}
            <span className={`tabular-nums ${producto.isSoldOut ? "text-tinta-suave line-through decoration-1" : ""}`}>
              {formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
              {producto.saleUnit === "WEIGHT" && <span className="text-[12px] font-medium text-tinta-suave"> /kg</span>}
            </span>
          </span>
          {producto.isSoldOut ? agotado : boton}
        </div>
      </li>
    );
  }

  if (estilo === "PLANCHA") {
    // Lo opcional no cambia el precio de la tarjeta: "desde" solo si lo que hay que elegir puede sumar.
    const suma = producto.groups.some((g) => g.kind === "CHOICE" && g.minSelect > 0 && g.options.some((o) => o.priceDeltaCents > 0));
    const importe = (
      <span className={`tabular-nums ${producto.isSoldOut ? "text-tinta-suave line-through decoration-1" : "text-(--precio)"}`}>
        {suma && <span className="text-[0.8em] text-tinta-suave">desde </span>}
        {formatearPesos(precioDeLista(producto.priceCents, producto.saleUnit))}
        {producto.saleUnit === "WEIGHT" && <span className="text-tinta-suave"> /kg</span>}
      </span>
    );
    const promo = producto.imageUrl && esDePromos(categoria);

    if (promo && primero) {
      return (
        <li className={`${tarjeta} rounded-tarjeta border border-linea bg-superficie sm:grid sm:grid-cols-[1.25fr_1fr] ${pedible ? "hover:border-tinta/25" : ""}`}>
          <Image src={producto.imageUrl!} alt="" width={720} height={450} sizes="(min-width: 640px) 360px, 100vw" className="aspect-[16/10] w-full object-cover sm:aspect-auto sm:h-full sm:min-h-64" />
          {/* En el celular el texto pisa la foto, que se funde con la tarjeta. */}
          <div className="capa-promo capa-promo-grande relative -mt-20 flex flex-col gap-2 bg-gradient-to-t from-superficie from-55% to-transparent px-4 pb-4 pt-16 sm:mt-0 sm:justify-end sm:bg-none sm:p-5">
            <h3 className="titulo text-[1.9rem]">{producto.name}</h3>
            {producto.description && <p className="text-[16px] leading-snug text-tinta-suave">{producto.description}</p>}
            <Etiquetas tags={producto.tags} estilo={estilo} />
            {!producto.isSoldOut && quedan}
            <div className="flex items-end justify-between gap-3 pt-1">
              <span className="titulo text-[2.35rem] sm:text-[2rem]">{importe}</span>
              {producto.isSoldOut ? agotado : boton}
            </div>
          </div>
        </li>
      );
    }

    if (promo) {
      return (
        <li className={`tarjeta-promo group/promo ${tarjeta} flex w-[74%] shrink-0 snap-start flex-col rounded-tarjeta border border-linea bg-superficie sm:w-auto sm:last:odd:col-span-2 ${pedible ? "hover:border-tinta/25" : ""}`}>
          <span className="block overflow-hidden">
            <Image src={producto.imageUrl!} alt="" width={560} height={315} sizes="(min-width: 640px) 330px, 75vw" className="foto-promo aspect-[16/9] w-full object-cover sm:group-last/promo:group-odd/promo:aspect-[5/2]" />
          </span>
          <div className="capa-promo relative flex flex-1 flex-col gap-1.5 p-4">
            <h3 className="titulo text-[1.25rem]">{producto.name}</h3>
            {producto.description && <p className="text-[15px] leading-snug text-tinta-suave">{producto.description}</p>}
            <Etiquetas tags={producto.tags} estilo={estilo} />
            {!producto.isSoldOut && quedan}
            <div className="mt-auto flex items-end justify-between gap-3 pt-2">
              <span className="titulo text-[1.6rem]">{importe}</span>
              {producto.isSoldOut ? agotado : boton}
            </div>
          </div>
        </li>
      );
    }

    const precios = producto.isSoldOut ? null : variantes(producto);
    return (
      <li className={`${tarjeta} rounded-tarjeta border border-linea bg-superficie ${pedible ? "hover:border-tinta/25" : ""}`}>
        <div className="flex items-stretch">
          {producto.imageUrl && <Image src={producto.imageUrl} alt="" width={128} height={128} className="capa-foto min-h-32 w-28 shrink-0 object-cover sm:w-32" />}
          <div className="flex min-w-0 flex-1 items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <h3 className="titulo text-[1.2rem]">{producto.name}</h3>
              {producto.description && <p className="mt-1 line-clamp-3 text-[14px] leading-snug text-tinta-suave">{producto.description}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 empty:hidden">
                {!precios && <span className="text-[18px] font-bold">{importe}</span>}
                <Etiquetas tags={producto.tags} estilo={estilo} />
                {producto.isSoldOut ? agotado : quedan}
              </div>
            </div>
            {boton}
          </div>
        </div>
        {precios && (
          <dl className="capa-tarjeta grid auto-cols-fr grid-flow-col divide-x divide-linea border-t border-linea bg-realce/45">
            {precios.map((v) => (
              <div key={v.id} className="px-2 py-2 text-center">
                <dt className="text-[13px] leading-tight text-tinta-suave">{v.name}</dt>
                <dd className="text-[16px] font-bold tabular-nums text-(--precio)">{formatearPesos(v.cents)}</dd>
              </div>
            ))}
          </dl>
        )}
      </li>
    );
  }

  if (estilo === "HORNO") {
    return (
      <li className={`${tarjeta} flex items-center gap-4 rounded-tarjeta border border-linea bg-superficie p-3 pr-4 ${pedible ? "hover:border-tinta/25" : ""}`}>
        {foto || (
          // Sin foto, el dibujo de lo que es en el color del local.
          <span aria-hidden className="grid size-[4.5rem] shrink-0 place-items-center rounded-full bg-realce text-acento">
            {createElement(iconoProducto(producto.name, categoria, Pizza), { className: "size-8", strokeWidth: 1.6 })}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="titulo text-[1.2rem]">{producto.name}</h3>
          {producto.description && <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-tinta-suave">{producto.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-[17px] font-bold">{precio}</span>
            <Etiquetas tags={producto.tags} estilo={estilo} />
            {producto.isSoldOut ? agotado : quedan}
          </div>
        </div>
        {boton}
      </li>
    );
  }

  if (estilo === "VEREDA") {
    return (
      <li className={`${tarjeta} flex items-center gap-4 px-4 py-4 ${pedible ? "hover:bg-realce/60" : ""}`}>
        {foto}
        <div className="min-w-0 flex-1">
          <h3 className="text-pretty text-[17px] font-semibold leading-snug text-tinta">{producto.name}</h3>
          {producto.description && <p className="mt-0.5 text-[15px] leading-snug text-tinta-suave">{producto.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-[17px] font-semibold">{precio}</span>
            <Etiquetas tags={producto.tags} estilo={estilo} />
            {producto.isSoldOut ? agotado : quedan}
          </div>
        </div>
        {boton}
      </li>
    );
  }

  if (estilo === "MANTEL") {
    return (
      <li className={`${tarjeta} -mx-3 flex items-center gap-4 rounded-tarjeta px-3 py-3.5 ${pedible ? "hover:bg-realce/70" : ""}`}>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline">
            <h3 className="titulo text-[1.3rem]">{producto.name}</h3>
            <span aria-hidden className="guia" />
            <span className="text-[16px] font-medium">{precio}</span>
          </div>
          {producto.description && <p className="mt-1 text-[15px] leading-relaxed text-tinta-suave">{producto.description}</p>}
          <div className="mt-1 flex items-center gap-3 empty:hidden">
            <Etiquetas tags={producto.tags} estilo={estilo} />
            {producto.isSoldOut ? agotado : quedan}
          </div>
        </div>
        {foto}
        {boton}
      </li>
    );
  }

  return (
    <li className={`${tarjeta} -mx-5 flex items-center gap-4 px-5 py-5 ${pedible ? "hover:bg-superficie" : ""}`}>
      {foto}
      <div className="min-w-0 flex-1">
        <h3 className="titulo text-[1.5rem] leading-none">{producto.name}</h3>
        {producto.description && <p className="mt-1.5 text-[15px] leading-snug text-tinta-suave">{producto.description}</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-[16px] font-semibold">{precio}</span>
          <Etiquetas tags={producto.tags} estilo={estilo} />
          {producto.isSoldOut ? agotado : quedan}
        </div>
      </div>
      {boton}
    </li>
  );
}
