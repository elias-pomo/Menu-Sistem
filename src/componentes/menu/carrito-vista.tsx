"use client";

import { ArrowLeft, Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { formatearPesos } from "@/lib/dinero";
import type { MenuPublico, ProductoPublico } from "@/modulos/menu/tipos";
import { textoEnvio } from "@/modulos/pedidos/envio";
import { precioDeLista, textoPeso } from "@/modulos/pedidos/peso";
import { aceptarPreciosActuales, cambiarCantidad, claveItem, evaluarCarrito, maximoParaItem, quitarItem, reemplazarItem, type ItemCarrito } from "./carrito";
import { useApertura } from "./estado-apertura";
import { HojaProducto } from "./hoja-producto";
import { MarcoMenu } from "./marco";
import { nombreDeLista } from "./textos";
import { Miniatura } from "./miniatura";
import { RepetirPedido } from "./repetir-pedido";
import { useCarrito } from "./use-carrito";

/** Barra superior de las pantallas del pedido: volver, título y nombre del local. */
export function BarraSuperior({ volver, etiquetaVolver, titulo, local }: { volver: string; etiquetaVolver: string; titulo: string; local: string }) {
  return (
    <header className="sticky top-0 z-10 border-b border-linea bg-lienzo/85 backdrop-blur-xl caramelo:border-b-0 caramelo:bg-lienzo">
      <span aria-hidden className="toldito hidden caramelo:block" />
      <div className="mx-auto flex h-16 max-w-2xl items-center gap-2 px-2">
        <Link href={volver} aria-label={etiquetaVolver} className="presionable grid size-11 place-items-center rounded-full text-tinta hover:bg-realce">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="titulo truncate text-[1.5rem] nocturno:text-[1.8rem] mantel:italic">{titulo}</h1>
        <span className="ml-auto hidden truncate pr-3 text-[14px] text-tinta-suave sm:block">{local}</span>
      </div>
    </header>
  );
}

/** Botón principal fijo abajo, con el total a la derecha. */
export const BOTON_PRINCIPAL =
  "presionable flex h-14 w-full items-center justify-between rounded-full bg-acento px-6 text-[16px] font-semibold text-sobre-acento mantel:rounded-tarjeta caramelo:h-[3.75rem] caramelo:font-display caramelo:text-[1.15rem] disabled:opacity-50 aria-disabled:opacity-50";

/** Página del carrito (RF-006): revisar, cambiar cantidades, editar opciones y quitar. */
export function CarritoVista({ menu }: { menu: MenuPublico }) {
  const { business: negocio } = menu;
  const lista = nombreDeLista(menu);
  const caramelo = negocio.menuStyle === "CARAMELO";
  const categoriaDe = new Map(menu.categories.flatMap((c) => c.products.map((p) => [p.id, c.name] as const)));
  const [carrito, guardar] = useCarrito(negocio.slug);
  const [editando, setEditando] = useState<{ producto: ProductoPublico; item: ItemCarrito } | null>(null);
  const apertura = useApertura(negocio);
  const resumen = evaluarCarrito(menu, carrito);
  const preciosCambiaron = resumen.lineas.some((l) => l.estado === "ok" && l.precioCambio);
  const faltaStock = resumen.lineas.some((l) => l.estado === "ok" && l.excede);
  const noDisponibles = resumen.lineas.filter((l) => l.estado === "no_disponible");
  const avanceMinimo = negocio.minOrderCents ? Math.min(1, resumen.subtotalCents / negocio.minOrderCents) : 1;

  return (
    <MarcoMenu estilo={negocio.menuStyle} color={negocio.primaryColor} slug={negocio.slug} className="pb-44">
      <BarraSuperior volver={`/${negocio.slug}`} etiquetaVolver={`Volver al ${lista}`} titulo="Tu pedido" local={negocio.name} />

      <main className="mx-auto max-w-2xl px-5 pt-5">
        {carrito.items.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-center">
            {caramelo && (
              <span aria-hidden className="mb-5 grid size-24 place-items-center rounded-full bg-realce text-[#8f6fc0]">
                <ShoppingBasket className="size-11" strokeWidth={1.5} />
              </span>
            )}
            <p className="titulo text-[1.75rem] mantel:italic">Tu carrito está vacío</p>
            <p className="mt-2 text-tinta-suave">Elegí algo del {lista} y aparece acá.</p>
            <Link href={`/${negocio.slug}`} className="presionable mt-6 inline-flex h-12 items-center rounded-full bg-acento px-6 font-semibold text-sobre-acento mantel:rounded-tarjeta">
              Ver {lista}
            </Link>
            <RepetirPedido menu={menu} guardar={guardar} className="mt-8 w-full max-w-md" />
          </div>
        ) : (
          <>
            {(preciosCambiaron || faltaStock || noDisponibles.length > 0) && (
              <div role="alert" className="mb-5 rounded-tarjeta border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 text-[15px] text-tinta">
                <p className="font-semibold">El {lista} cambió desde que armaste el pedido.</p>
                <p className="mt-1 text-tinta-suave">
                  {noDisponibles.length > 0 && "Quitá los productos marcados para seguir. "}
                  {faltaStock && "De algún producto queda menos de lo que pediste. "}
                  {preciosCambiaron && "Algunos precios cambiaron: ya ves los nuevos."}
                </p>
                {(preciosCambiaron || faltaStock) && (
                  <button
                    type="button"
                    onClick={() => guardar((c) => aceptarPreciosActuales(c, resumen.lineas, negocio.menuVersion))}
                    className="presionable mt-3 h-11 rounded-full bg-tinta px-4 font-semibold text-lienzo"
                  >
                    {faltaStock ? "Ajustar el pedido" : "Aceptar precios nuevos"}
                  </button>
                )}
              </div>
            )}

            <div className="ticket-sombra">
            <div className="ticket">
            <ul className="overflow-hidden rounded-tarjeta border border-linea bg-superficie caramelo:rounded-none caramelo:border-0 caramelo:bg-transparent">
              {resumen.lineas.map((linea, i) => {
                const { item } = linea;
                const nombre = linea.producto?.name ?? "Producto";
                const unidad = linea.producto?.saleUnit ?? "UNIT";
                const porPeso = unidad === "WEIGHT";
                const paso = porPeso ? "50 gramos" : "uno";
                return (
                  <li
                    key={item.key}
                    style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}
                    className={`p-4 transition-colors caramelo:motion-safe:animate-[aparecer_380ms_var(--ease-salida)_both] ${i ? "perforado border-t border-linea" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      {caramelo && <Miniatura producto={linea.producto} categoria={categoriaDe.get(item.productId) ?? ""} indice={i} className="size-[3.75rem] rounded-[1.125rem]" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-pretty text-[16px] font-semibold">{nombre}</p>
                        {linea.estado === "ok" && linea.detalle && <p className="mt-0.5 text-[14px] leading-snug text-tinta-suave">{linea.detalle}</p>}
                        {item.note && <p className="mt-1 text-[14px] italic text-tinta-suave">“{item.note}”</p>}
                        {linea.estado === "no_disponible" && <p className="mt-1 text-[14px] font-medium text-red-700 oscuro:text-red-400">{linea.motivo}</p>}
                        {linea.estado === "ok" && linea.excede && <p className="mt-1 text-[14px] font-medium text-red-700 oscuro:text-red-400">{linea.excede}</p>}
                        {linea.estado === "ok" && linea.precioCambio && (
                          <p className="mt-1 text-[14px] text-amber-700 oscuro:text-amber-400">
                            Antes {formatearPesos(precioDeLista(item.unitCents, unidad))}, ahora {formatearPesos(precioDeLista(linea.unitCents, unidad))} {porPeso ? "el kilo" : "c/u"}
                          </p>
                        )}
                      </div>
                      {linea.estado === "ok" && <p className="text-[16px] font-semibold tabular-nums caramelo:font-display caramelo:text-[1.15rem]">{formatearPesos(linea.lineCents)}</p>}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      {linea.estado === "ok" && (
                        <>
                          <div className="flex items-center rounded-full border border-linea mantel:rounded-tarjeta caramelo:border-0 caramelo:bg-superficie caramelo:shadow-[0_4px_12px_-6px_rgb(96_52_140/0.45)]">
                            <button
                              type="button"
                              onClick={() => guardar((c) => cambiarCantidad(c, item.key, Math.min(item.quantity - 1, linea.maximo)))}
                              aria-label={`Restar ${paso} de ${nombre}`}
                              className="presionable grid size-11 place-items-center rounded-full"
                            >
                              <Minus className="size-4" aria-hidden />
                            </button>
                            <span className={`text-center font-semibold tabular-nums ${porPeso ? "w-16" : "w-6"}`}>{porPeso ? textoPeso(item.quantity) : item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => guardar((c) => cambiarCantidad(c, item.key, item.quantity + 1, linea.maximo))}
                              disabled={item.quantity >= linea.maximo}
                              aria-label={`Sumar ${paso} de ${nombre}`}
                              className="presionable grid size-11 place-items-center rounded-full disabled:text-tinta/25 caramelo:bg-acento caramelo:text-sobre-acento"
                            >
                              <Plus className="size-4" aria-hidden />
                            </button>
                          </div>
                          {(linea.producto.groups.length > 0 || porPeso) && (
                            <button
                              type="button"
                              onClick={() => setEditando({ producto: linea.producto, item })}
                              className="presionable h-11 rounded-full px-4 text-[15px] font-medium text-tinta underline max-[360px]:px-1.5 decoration-linea underline-offset-4 hover:decoration-tinta"
                            >
                              Editar
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => guardar((c) => quitarItem(c, item.key))}
                        aria-label={`Quitar ${nombre}`}
                        className="presionable ml-auto grid size-11 place-items-center rounded-full text-tinta-suave hover:bg-realce hover:text-tinta"
                      >
                        <Trash2 className="size-[1.15rem]" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <dl className="perforado mt-5 space-y-2 px-1 text-[15px] caramelo:mt-0 caramelo:px-4 caramelo:pt-4">
              <div className="flex justify-between">
                <dt className="text-tinta-suave">Subtotal</dt>
                <dd className="font-semibold tabular-nums caramelo:font-display caramelo:text-[1.35rem] caramelo:leading-none">{formatearPesos(resumen.subtotalCents)}</dd>
              </div>
              {negocio.deliveryEnabled && (
                <div className="flex justify-between">
                  <dt className="text-tinta-suave">Envío (si elegís delivery)</dt>
                  <dd className="tabular-nums">{textoEnvio(negocio).replace("Envío ", "").replace(/^./, (l) => l.toUpperCase())}</dd>
                </div>
              )}
            </dl>

            {resumen.lineas.some((l) => l.estado === "ok" && l.producto.saleUnit === "WEIGHT") && (
              <p className="mt-3 px-1 text-[14px] text-tinta-suave caramelo:px-4">Lo que va por peso puede variar apenas al cortarlo: el local te confirma el total final.</p>
            )}
            </div>
            </div>

            {negocio.minOrderCents > 0 && (
              <div className="mt-5 rounded-tarjeta border border-linea bg-superficie px-4 py-3.5">
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-medium">
                    {resumen.faltanteMinimoCents > 0 ? `Te faltan ${formatearPesos(resumen.faltanteMinimoCents)}` : "Llegaste al mínimo"}
                  </span>
                  <span className="tabular-nums text-tinta-suave">Mínimo {formatearPesos(negocio.minOrderCents)}</span>
                </div>
                {caramelo ? (
                  <div className="minimo" style={{ "--avance": avanceMinimo } as CSSProperties} aria-hidden>
                    <span className="minimo-pista">
                      <span className="minimo-relleno" />
                    </span>
                    <span className="minimo-canasta">
                      <span className="grid size-8 place-items-center rounded-full bg-acento text-sobre-acento">
                        <ShoppingBasket className="size-4" />
                      </span>
                    </span>
                  </div>
                ) : (
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-realce" aria-hidden>
                  <div style={{ transform: `scaleX(${avanceMinimo})` }} className="h-full origin-left rounded-full bg-acento transition-transform duration-500 ease-salida" />
                </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {carrito.items.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-lienzo/90 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
          <div className="mx-auto max-w-2xl">
            {apertura?.abierto && !resumen.hayProblemas && resumen.faltanteMinimoCents === 0 ? (
              <Link href={`/${negocio.slug}/confirmar`} className={BOTON_PRINCIPAL}>
                <span>Continuar</span>
                <span className="tabular-nums">{formatearPesos(resumen.subtotalCents)}</span>
              </Link>
            ) : (
              <>
                <button type="button" disabled className={BOTON_PRINCIPAL}>
                  <span>Continuar</span>
                  <span className="tabular-nums">{formatearPesos(resumen.subtotalCents)}</span>
                </button>
                <p className="mt-2 text-center text-[14px] text-tinta-suave">
                  {apertura && !apertura.abierto
                    ? "Ahora no estamos tomando pedidos."
                    : resumen.hayProblemas
                      ? `Resolvé los cambios del ${lista} para seguir.`
                      : resumen.faltanteMinimoCents > 0
                        ? "Sumá algo más para llegar al pedido mínimo."
                        : ""}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      <HojaProducto
        menu={menu}
        producto={editando?.producto ?? null}
        inicial={editando?.item ?? null}
        onCerrar={() => setEditando(null)}
        enCarrito={editando ? carrito.items.reduce((s, i) => (i.productId === editando.producto.id && i.key !== editando.item.key ? s + i.quantity : s), 0) : 0}
        onConfirmar={(nuevo) =>
          editando &&
          guardar((c) => {
            const sinEditado = quitarItem(c, editando.item.key);
            return reemplazarItem(c, editando.item.key, nuevo, negocio.menuVersion, maximoParaItem(sinEditado, editando.producto, claveItem(nuevo.productId, nuevo.optionIds, nuevo.note)));
          })
        }
      />
    </MarcoMenu>
  );
}
