"use client";

import { ArrowLeft, Bike, Minus, Pencil, Plus, Search, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { buscarProductos, crearIndice } from "@/componentes/menu/buscar";
import { agregarItem, CARRITO_VACIO, cambiarCantidad, evaluarCarrito, maximoParaItem, quitarItem, reemplazarItem, type Carrito, type ItemCarrito } from "@/componentes/menu/carrito";
import { HojaProducto } from "@/componentes/menu/hoja-producto";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos, pesosACentavos } from "@/lib/dinero";
import type { MenuPublico, ProductoPublico } from "@/modulos/menu/tipos";
import { barrioDeEntrega, buscarZona, zonaUnica } from "@/modulos/pedidos/envio";
import { ETIQUETA_ORIGEN, ORIGENES_MANUALES } from "@/modulos/pedidos/origen";
import { precioDeLista, textoCantidad } from "@/modulos/pedidos/peso";
import { ErrorApi, llamarApi } from "./api";

type Origen = (typeof ORIGENES_MANUALES)[number];
type Datos = {
  source: Origen;
  delivery: boolean;
  name: string;
  phone: string;
  neighborhood: string;
  street: string;
  reference: string;
  pago: "CASH" | "TRANSFER";
  pagoCon: string;
  cobrado: boolean;
  minutos: number | null;
  note: string;
};
type Borrador = { slug: string; guardado: number; solicitud: string; carrito: Carrito; datos: Datos };

/** El pedido a medio cargar aguanta que el celular cierre el panel mientras se mira el chat. */
const CLAVE = "panel:pedido-borrador";
const VENCE_MS = 2 * 3_600_000;
const MINUTOS = [15, 30, 45, 60];

const CAMPO = "mt-1 h-12 w-full rounded-tarjeta border border-linea bg-superficie px-4";
const TARJETA = "rounded-tarjeta border border-linea bg-superficie p-4";
const chip = (activo: boolean) => `h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${activo ? "border-acento bg-acento text-sobre-acento" : "border-linea bg-superficie"}`;

const datosVacios = (menu: MenuPublico): Datos => ({
  source: "WHATSAPP",
  delivery: false,
  name: "",
  phone: "",
  neighborhood: "",
  street: "",
  reference: "",
  pago: menu.business.acceptCash ? "CASH" : "TRANSFER",
  pagoCon: "",
  cobrado: false,
  minutos: null,
  note: "",
});

function leerBorrador(slug: string): Borrador | null {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as Borrador | null;
    return b && b.slug === slug && Date.now() - b.guardado < VENCE_MS && Array.isArray(b.carrito?.items) ? b : null;
  } catch {
    return null;
  }
}

/** Cargar un pedido de quien no usó el menú: primero los productos, después los datos. */
export function NuevoPedido({ menu }: { menu: MenuPublico }) {
  // El borrador está en el dispositivo: se lee recién en el navegador.
  return useHidratado() ? <Formulario menu={menu} /> : <p className="text-tinta-suave">Cargando el menú…</p>;
}

function Formulario({ menu }: { menu: MenuPublico }) {
  const { business: negocio } = menu;
  const router = useRouter();
  const [inicial] = useState(() => leerBorrador(negocio.slug));
  const [carrito, setCarrito] = useState<Carrito>(inicial?.carrito ?? CARRITO_VACIO);
  const [datos, setDatos] = useState<Datos>(() => ({ ...datosVacios(menu), ...inicial?.datos }));
  // El mismo id hasta que se cargue: reintentar sin conexión no duplica el pedido.
  const [solicitud, setSolicitud] = useState(() => inicial?.solicitud ?? crypto.randomUUID());
  const [paso, setPaso] = useState<"productos" | "datos">("productos");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const arriba = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (carrito.items.length) localStorage.setItem(CLAVE, JSON.stringify({ slug: negocio.slug, guardado: Date.now(), solicitud, carrito, datos } satisfies Borrador));
      else localStorage.removeItem(CLAVE);
    } catch {}
  }, [carrito, datos, solicitud, negocio.slug]);

  const resumen = evaluarCarrito(menu, carrito);
  const zonas = negocio.deliveryZones;
  const zona = buscarZona(zonas, { neighborhood: datos.neighborhood });
  const envio = !datos.delivery ? 0 : zonas.length ? (zona?.feeCents ?? 0) : negocio.deliveryFeeCents;
  const total = resumen.subtotalCents + envio;
  // El precio que cambió no traba: se cobra el de ahora, que es el que se ve.
  const conProblemas = resumen.lineas.some((l) => l.estado !== "ok" || l.excede);
  const vacio = carrito.items.length === 0;

  function limpiar() {
    setCarrito(CARRITO_VACIO);
    setDatos(datosVacios(menu));
    setSolicitud(crypto.randomUUID());
    setPaso("productos");
    setError(null);
  }
  function irA(p: "productos" | "datos") {
    setPaso(p);
    arriba.current?.scrollIntoView({ block: "start" });
  }

  async function cargar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError(null);
    const pagoCon = datos.pago === "CASH" && !datos.cobrado && datos.pagoCon.trim() ? pesosACentavos(datos.pagoCon) : null;
    if (datos.pago === "CASH" && !datos.cobrado && datos.pagoCon.trim() && pagoCon === null) {
      setError(new ErrorApi("VALIDATION_ERROR", "Revisá los datos marcados.", { "payment.changeFor": "Escribí un importe, por ejemplo 20.000." }));
      return;
    }
    setEnviando(true);
    try {
      await llamarApi("POST", "/api/v1/admin/orders", {
        clientRequestId: solicitud,
        source: datos.source,
        fulfillment: datos.delivery ? "DELIVERY" : "PICKUP",
        customer: { name: datos.name || null, phone: datos.phone || null },
        address: datos.delivery ? { zoneId: zona?.id ?? null, neighborhood: barrioDeEntrega(zonas, zona, datos.neighborhood), street: datos.street, reference: datos.reference || null } : null,
        payment: { method: datos.pago, changeFor: pagoCon },
        paid: datos.cobrado,
        estimatedMinutes: datos.minutos,
        note: datos.note || null,
        items: resumen.lineas.map((l) => ({
          productId: l.item.productId,
          quantity: l.item.quantity,
          optionIds: l.item.optionIds,
          note: l.item.note,
          expectedUnitCents: l.estado === "ok" ? l.unitCents : l.item.unitCents,
        })),
      });
      limpiar();
      router.push("/admin");
    } catch (err) {
      const fallo = err instanceof ErrorApi ? err : new ErrorApi("INTERNAL_ERROR", "Ocurrió un error.");
      if (fallo.code === "MENU_CHANGED") {
        router.refresh();
        setError(new ErrorApi(fallo.code, "Cambió algo en el menú mientras cargabas. Revisá los productos y el total, y volvé a cargarlo."));
      } else setError(fallo);
    }
    setEnviando(false);
  }

  return (
    <div ref={arriba} className="scroll-mt-4">
      <div className="mb-4 flex items-center gap-2">
        {paso === "datos" ? (
          <button type="button" onClick={() => irA("productos")} aria-label="Volver a los productos" className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-realce">
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        ) : (
          <Link href="/admin" aria-label="Volver a Pedidos" className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-realce">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        )}
        <h1 className="mr-auto titulo text-[1.9rem]">Nuevo pedido</h1>
        {!vacio && (
          <button type="button" onClick={limpiar} className="h-11 px-2 text-sm font-medium underline underline-offset-4">
            Vaciar
          </button>
        )}
      </div>

      {paso === "productos" || vacio ? (
        <Productos menu={menu} carrito={carrito} onCambiar={setCarrito} />
      ) : (
        <form id="nuevo-pedido" method="post" noValidate onSubmit={cargar}>
          <DatosDelPedido menu={menu} datos={datos} onCambiar={(c) => setDatos((d) => ({ ...d, ...c }))} errores={error?.fields ?? {}} total={total} />
          <dl className={`${TARJETA} mt-4 space-y-1`}>
            <div className="flex justify-between">
              <dt className="text-tinta-suave">Productos</dt>
              <dd className="tabular-nums">{formatearPesos(resumen.subtotalCents)}</dd>
            </div>
            {datos.delivery && (
              <div className="flex justify-between">
                <dt className="text-tinta-suave">Envío</dt>
                <dd className="tabular-nums">{zonas.length && !zona ? "Elegí el barrio" : envio ? formatearPesos(envio) : "Sin cargo"}</dd>
              </div>
            )}
          </dl>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {error.message}
        </p>
      )}

      {!vacio && (
        <div className="sticky bottom-20 z-10 mt-5 md:bottom-4">
          {conProblemas && <p className="mb-2 rounded-tarjeta bg-amber-100 px-4 py-2 text-sm text-amber-900">Hay productos sin stock o que ya no están. Sacalos o cambiá la cantidad.</p>}
          {/* Con la misma clave, React reusa el botón y el toque en "Continuar" también enviaría el formulario. */}
          {paso === "productos" ? (
            <button key="continuar" type="button" disabled={conProblemas} onClick={() => irA("datos")} className="flex h-14 w-full items-center justify-between rounded-full bg-acento px-6 font-semibold text-sobre-acento shadow-lg disabled:opacity-60">
              <span>Continuar</span>
              <span className="tabular-nums">{formatearPesos(resumen.subtotalCents)}</span>
            </button>
          ) : (
            <button key="cargar" type="submit" form="nuevo-pedido" disabled={enviando || conProblemas} className="flex h-14 w-full items-center justify-between rounded-full bg-acento px-6 font-semibold text-sobre-acento shadow-lg disabled:opacity-60">
              <span>{enviando ? "Cargando…" : "Cargar pedido"}</span>
              <span className="tabular-nums">{formatearPesos(total)}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Productos({ menu, carrito, onCambiar }: { menu: MenuPublico; carrito: Carrito; onCambiar: (c: Carrito) => void }) {
  const [consulta, setConsulta] = useState("");
  const [categoria, setCategoria] = useState(menu.categories[0]?.id ?? "");
  const [abierto, setAbierto] = useState<{ producto: ProductoPublico; editando: ItemCarrito | null } | null>(null);
  const indice = useMemo(() => crearIndice(menu.categories), [menu]);
  const visibles = consulta.trim() ? buscarProductos(indice, consulta).slice(0, 40) : (menu.categories.find((c) => c.id === categoria) ?? menu.categories[0])?.products ?? [];
  const { lineas } = evaluarCarrito(menu, carrito);
  const version = menu.business.menuVersion;
  const enCarrito = (id: string) => carrito.items.filter((i) => i.productId === id).reduce((s, i) => s + i.quantity, 0);

  function tocar(p: ProductoPublico) {
    if (p.groups.length || p.saleUnit === "WEIGHT") setAbierto({ producto: p, editando: null });
    else onCambiar(agregarItem(carrito, { productId: p.id, quantity: 1, optionIds: [], note: null, unitCents: p.priceCents }, version, maximoParaItem(carrito, p, null)));
  }

  return (
    <>
      {lineas.length > 0 && (
        <section aria-labelledby="titulo-cargados" className={`${TARJETA} mb-4`}>
          <h2 id="titulo-cargados" className="font-semibold">
            En el pedido
          </h2>
          <ul className="mt-1 divide-y divide-linea">
            {lineas.map((l) => {
              const nombre = l.producto?.name ?? "Producto que ya no está";
              const maximo = l.estado === "ok" ? l.maximo : 0;
              return (
                <li key={l.item.key} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">{nombre}</p>
                    {l.estado === "ok" ? (
                      <p className="text-sm text-tinta-suave">
                        {[l.detalle, l.item.note].filter(Boolean).join(" · ")}
                        <span className="block tabular-nums">{formatearPesos(l.lineCents)}</span>
                        {l.excede && <span className="block font-medium text-red-700">{l.excede}</span>}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-red-700">{l.motivo}</p>
                    )}
                  </div>
                  {l.producto && (
                    <button type="button" onClick={() => setAbierto({ producto: l.producto!, editando: l.item })} aria-label={`Editar ${nombre}`} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-realce">
                      <Pencil className="size-4" aria-hidden />
                    </button>
                  )}
                  <div className="flex shrink-0 items-center rounded-full border border-linea">
                    <button
                      type="button"
                      onClick={() => onCambiar(l.item.quantity <= 1 ? quitarItem(carrito, l.item.key) : cambiarCantidad(carrito, l.item.key, l.item.quantity - 1))}
                      aria-label={`${l.item.quantity <= 1 ? "Quitar" : "Restar"} ${nombre}`}
                      className="grid size-11 place-items-center"
                    >
                      <Minus className="size-4" aria-hidden />
                    </button>
                    <span className="min-w-6 text-center font-semibold tabular-nums">{textoCantidad(l.item.quantity, l.producto?.saleUnit ?? "UNIT")}</span>
                    <button
                      type="button"
                      disabled={l.item.quantity >= maximo}
                      onClick={() => onCambiar(cambiarCantidad(carrito, l.item.key, l.item.quantity + 1, maximo))}
                      aria-label={`Sumar ${nombre}`}
                      className="grid size-11 place-items-center disabled:opacity-30"
                    >
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <label className="relative block">
        <span className="sr-only">Buscar un producto</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-tinta-suave" aria-hidden />
        <input type="search" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Buscar un producto" className="h-12 w-full rounded-tarjeta border border-linea bg-superficie pl-12 pr-4" />
      </label>
      {!consulta.trim() && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Categorías">
          {menu.categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === categoria} onClick={() => setCategoria(c.id)} className={chip(c.id === categoria)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-3 divide-y divide-linea rounded-tarjeta border border-linea bg-superficie">
        {visibles.map((p) => {
          const cargados = enCarrito(p.id);
          return (
            <li key={p.id}>
              <button type="button" disabled={p.isSoldOut} onClick={() => tocar(p)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-realce disabled:text-tinta-suave">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">
                    <span className="sr-only">Agregar </span>
                    {p.name}
                  </span>
                  <span className="block text-sm tabular-nums text-tinta-suave">
                    {p.isSoldOut ? "Agotado" : `${formatearPesos(precioDeLista(p.priceCents, p.saleUnit))}${p.saleUnit === "WEIGHT" ? " el kilo" : ""}`}
                  </span>
                </span>
                {cargados > 0 && <span className="rounded-full bg-realce px-2.5 py-1 text-sm font-bold tabular-nums">{textoCantidad(cargados, p.saleUnit)}</span>}
                {!p.isSoldOut && <Plus className="size-5 shrink-0" aria-hidden />}
              </button>
            </li>
          );
        })}
        {visibles.length === 0 && <li className="px-4 py-6 text-center text-tinta-suave">No encontramos ese producto. Probá con otra palabra.</li>}
      </ul>

      <HojaProducto
        menu={menu}
        producto={abierto?.producto ?? null}
        inicial={abierto?.editando ?? null}
        enCarrito={abierto ? enCarrito(abierto.producto.id) - (abierto.editando?.quantity ?? 0) : 0}
        onCerrar={() => setAbierto(null)}
        onConfirmar={(item) => {
          if (!abierto) return;
          const maximo = maximoParaItem(carrito, abierto.producto, abierto.editando?.key ?? null);
          onCambiar(abierto.editando ? reemplazarItem(carrito, abierto.editando.key, item, version, maximo) : agregarItem(carrito, item, version, maximo));
        }}
      />
    </>
  );
}

function DatosDelPedido({ menu, datos: d, onCambiar, errores, total }: { menu: MenuPublico; datos: Datos; onCambiar: (c: Partial<Datos>) => void; errores: Record<string, string>; total: number }) {
  const { business: negocio } = menu;
  const zona = buscarZona(negocio.deliveryZones, { neighborhood: d.neighborhood });
  const errorDe = (clave: string) => errores[clave] && <span className="mt-1 block text-sm text-red-700">{errores[clave]}</span>;
  const opcional = <span className="ml-2 text-sm text-tinta-suave">Opcional</span>;
  return (
    <div className="flex flex-col gap-4">
      <fieldset className={TARJETA}>
        <legend className="sr-only">Por dónde pidió</legend>
        <p aria-hidden className="font-semibold">
          ¿Por dónde pidió?
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ORIGENES_MANUALES.map((o) => (
            <button key={o} type="button" aria-pressed={d.source === o} onClick={() => onCambiar({ source: o })} className={chip(d.source === o)}>
              {ETIQUETA_ORIGEN[o]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={`${TARJETA} grid gap-4 sm:grid-cols-2`}>
        <label className="block">
          <span className="font-medium">Nombre</span>
          {opcional}
          <input value={d.name} onChange={(e) => onCambiar({ name: e.target.value })} maxLength={80} autoComplete="off" className={CAMPO} />
          {errorDe("customer.name")}
        </label>
        <label className="block">
          <span className="font-medium">Celular</span>
          {opcional}
          <input value={d.phone} onChange={(e) => onCambiar({ phone: e.target.value })} type="tel" inputMode="tel" maxLength={30} autoComplete="off" placeholder="381 555 1234" className={CAMPO} />
          {errorDe("customer.phone") || <span className="mt-1 block text-sm text-tinta-suave">Con el celular podés mandarle el seguimiento por WhatsApp.</span>}
        </label>
      </div>

      <div className={TARJETA}>
        <p className="font-semibold">Entrega</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" aria-pressed={!d.delivery} onClick={() => onCambiar({ delivery: false })} className={`${chip(!d.delivery)} inline-flex items-center gap-2`}>
            <Store className="size-4" aria-hidden /> Retira
          </button>
          {negocio.deliveryEnabled && (
            <button type="button" aria-pressed={d.delivery} onClick={() => onCambiar({ delivery: true })} className={`${chip(d.delivery)} inline-flex items-center gap-2`}>
              <Bike className="size-4" aria-hidden /> Delivery
            </button>
          )}
        </div>
        {d.delivery && (
          <div className="mt-4 grid gap-4">
            <label className="block">
              <span className="font-medium">Barrio</span>
              {negocio.deliveryZones.length > 0 && !zonaUnica(negocio.deliveryZones) ? (
                <select value={zona?.id ?? ""} onChange={(e) => onCambiar({ neighborhood: negocio.deliveryZones.find((z) => z.id === e.target.value)?.name ?? "" })} className={CAMPO}>
                  <option value="" disabled>
                    Elegí el barrio
                  </option>
                  {negocio.deliveryZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} · {z.feeCents ? formatearPesos(z.feeCents) : "Sin cargo"}
                    </option>
                  ))}
                </select>
              ) : (
                <input value={d.neighborhood} onChange={(e) => onCambiar({ neighborhood: e.target.value })} maxLength={60} autoComplete="off" className={CAMPO} />
              )}
              {errorDe("address.neighborhood")}
            </label>
            <label className="block">
              <span className="font-medium">Dirección</span>
              <input value={d.street} onChange={(e) => onCambiar({ street: e.target.value })} maxLength={80} autoComplete="off" placeholder="Manzana 5, casa 12" className={CAMPO} />
              {errorDe("address.street")}
            </label>
            <label className="block">
              <span className="font-medium">Referencia</span>
              {opcional}
              <input value={d.reference} onChange={(e) => onCambiar({ reference: e.target.value })} maxLength={120} autoComplete="off" className={CAMPO} />
            </label>
          </div>
        )}
      </div>

      <div className={TARJETA}>
        <p className="font-semibold">Pago</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {negocio.acceptCash && (
            <button type="button" aria-pressed={d.pago === "CASH"} onClick={() => onCambiar({ pago: "CASH" })} className={chip(d.pago === "CASH")}>
              Efectivo
            </button>
          )}
          {negocio.acceptTransfer && (
            <button type="button" aria-pressed={d.pago === "TRANSFER"} onClick={() => onCambiar({ pago: "TRANSFER" })} className={chip(d.pago === "TRANSFER")}>
              Transferencia
            </button>
          )}
        </div>
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={d.cobrado} onChange={(e) => onCambiar({ cobrado: e.target.checked })} className="size-5 accent-emerald-700" />
          Ya lo cobré
        </label>
        {d.pago === "CASH" && !d.cobrado && (
          <label className="mt-2 block">
            <span className="font-medium">¿Con cuánto paga?</span>
            {opcional}
            <input value={d.pagoCon} onChange={(e) => onCambiar({ pagoCon: e.target.value })} inputMode="decimal" autoComplete="off" placeholder={formatearPesos(total).replace(/[^\d.,]/g, "")} className={CAMPO} />
            {errorDe("payment.changeFor")}
          </label>
        )}
      </div>

      <div className={TARJETA}>
        <p className="font-semibold">
          ¿En cuánto está listo?<span className="font-normal">{opcional}</span>
        </p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {MINUTOS.map((m) => (
            <button key={m} type="button" aria-pressed={d.minutos === m} onClick={() => onCambiar({ minutos: d.minutos === m ? null : m })} className={chip(d.minutos === m).replace("px-4", "px-1")}>
              {m} min
            </button>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="font-medium">Aclaraciones</span>
          {opcional}
          <textarea value={d.note} onChange={(e) => onCambiar({ note: e.target.value })} maxLength={300} rows={2} className={`${CAMPO} h-auto resize-none py-3`} />
          {errorDe("note")}
        </label>
      </div>
    </div>
  );
}
