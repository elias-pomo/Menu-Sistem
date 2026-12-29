"use client";

import { Bike, Check, Smartphone, Store, Tablet, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useHidratado } from "@/componentes/use-hidratado";
import { formatearPesos, sumarCentavos } from "@/lib/dinero";
import type { NegocioPublico, TrabajoPublico } from "@/modulos/menu/tipos";
import { EJEMPLO_MODELO, MARCAS, MAXIMO_TRABAJOS } from "@/modulos/reparaciones/equipos";
import type { Ingreso, TipoEquipo } from "@/modulos/reparaciones/estados";
import { barrioDeEntrega, buscarZona, rangoEnvio } from "@/modulos/pedidos/envio";
import { CampoBarrio } from "./campo-barrio";
import { BarraSuperior, BOTON_PRINCIPAL } from "./carrito-vista";
import { guardarDatosCliente, leerDatosCliente, type DatosCliente } from "./datos-cliente";
import { MarcoMenu } from "./marco";

const LEYENDA = "titulo text-[1.45rem] nocturno:text-[1.6rem] mantel:italic";
const CAMPO =
  "mt-1.5 h-12 w-full rounded-tarjeta border border-linea bg-superficie px-4 text-tinta outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-tinta-suave/80 focus:border-tinta focus:ring-4 focus:ring-acento/25 aria-invalid:border-red-600";
const OTRA = "Otra";

type ErrorApi = { code: string; message: string; fields?: Record<string, string> };

/** Pedir una reparación: equipo, trabajos con precio, falla, cómo llega y datos. El total está siempre a la vista. */
export function FormularioReparacion({ negocio, trabajos }: { negocio: NegocioPublico; trabajos: TrabajoPublico[] }) {
  const hidratado = useHidratado();
  return (
    <MarcoMenu estilo={negocio.menuStyle} color={negocio.primaryColor} slug={negocio.slug}>
      {hidratado ? <Formulario negocio={negocio} trabajos={trabajos} /> : <div className="mx-auto h-96 max-w-2xl" aria-busy="true" />}
    </MarcoMenu>
  );
}

function Formulario({ negocio, trabajos }: { negocio: NegocioPublico; trabajos: TrabajoPublico[] }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoEquipo>("PHONE");
  const [marca, setMarca] = useState("");
  const [otraMarca, setOtraMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set());
  const [diagnostico, setDiagnostico] = useState(trabajos.length === 0);
  const [falla, setFalla] = useState("");
  const [detalles, setDetalles] = useState("");
  const [ingreso, setIngreso] = useState<Ingreso>("DROP_OFF");
  const [datos, setDatos] = useState<DatosCliente>(leerDatosCliente);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  /** Envíos rechazados: el foco salta al error solo al enviar, nunca mientras se corrige. */
  const [rechazos, setRechazos] = useState(0);
  const formulario = useRef<HTMLFormElement>(null);
  // El mismo id en los reintentos: un doble toque no crea dos solicitudes.
  const solicitud = useRef(crypto.randomUUID());

  const campos = error?.fields ?? {};
  /** El error de un campo se borra apenas se corrige; el aviso de abajo, cuando no queda ninguno. */
  const conError = (campo: string) => ({
    error: campos[campo],
    onCorregir: () =>
      setError((e) => {
        if (!e?.fields?.[campo]) return e;
        const fields = Object.fromEntries(Object.entries(e.fields).filter(([c]) => c !== campo));
        return Object.keys(fields).length ? { ...e, fields } : null;
      }),
  });
  // Se recalcula con la lista vigente: si un precio cambió, el total ya sale con el nuevo.
  const seleccion = trabajos.filter((t) => elegidos.has(t.id));
  const zonas = negocio.deliveryZones;
  const zona = buscarZona(zonas, { neighborhood: datos.neighborhood });
  const retiro = ingreso === "HOME_PICKUP" ? (zonas.length ? (zona?.feeCents ?? 0) : negocio.deliveryFeeCents) : 0;
  const tarifa = rangoEnvio(negocio);
  const total = sumarCentavos([...seleccion.map((t) => t.priceCents), retiro]);

  // Lleva al primer campo con error, que puede haber quedado fuera de la pantalla.
  useEffect(() => {
    if (rechazos) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [rechazos]);

  function alternar(id: string) {
    setDiagnostico(false);
    conError("services").onCorregir();
    setElegidos((s) => {
      const copia = new Set(s);
      if (!copia.delete(id) && copia.size < MAXIMO_TRABAJOS) copia.add(id);
      return copia;
    });
  }

  async function enviar() {
    setEnviando(true);
    setError(null);
    guardarDatosCliente(datos);
    try {
      const r = await fetch(`/api/v1/public/${negocio.slug}/repairs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequestId: solicitud.current,
          deviceType: tipo,
          deviceBrand: marca === OTRA ? otraMarca : marca,
          deviceModel: modelo,
          services: seleccion.map((t) => ({ id: t.id, expectedCents: t.priceCents })),
          diagnosis: diagnostico,
          fault: falla,
          details: detalles || null,
          intake: ingreso,
          customer: { name: datos.name, phone: datos.phone },
          address: ingreso === "HOME_PICKUP" ? { neighborhood: barrioDeEntrega(zonas, zona, datos.neighborhood), street: datos.street, reference: datos.reference || null } : null,
        }),
      });
      const cuerpo = await r.json().catch(() => null);
      if (r.ok) {
        router.replace(`/${negocio.slug}/reparacion/${cuerpo.repair.token}`);
        return;
      }
      solicitud.current = crypto.randomUUID();
      const e: ErrorApi = cuerpo?.error ?? { code: "INTERNAL_ERROR", message: "Ocurrió un error. Probá de nuevo." };
      setError(e);
      if (e.fields) setRechazos((n) => n + 1);
      if (e.code === "MENU_CHANGED") router.refresh();
    } catch {
      setError({ code: "NETWORK", message: "No hay conexión. Revisá tu internet y volvé a enviar la solicitud." });
    }
    setEnviando(false);
  }

  const cambiar = (campo: keyof DatosCliente) => (valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));
  const marcaFinal = marca === OTRA ? otraMarca : marca;

  return (
    <div className="min-h-dvh pb-44">
      <BarraSuperior volver={`/${negocio.slug}`} etiquetaVolver="Volver al catálogo" titulo="Reparar mi equipo" local={negocio.name} />
      <form
        ref={formulario}
        id="reparacion"
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!enviando) enviar();
        }}
        className="mx-auto flex max-w-2xl flex-col gap-10 px-5 pt-6"
      >
        <fieldset className="flex flex-col gap-5">
          <legend className={`${LEYENDA} mb-3`}>¿Qué equipo es?</legend>
          <Segmentado
            nombre="tipo"
            valor={tipo}
            onCambio={(v) => {
              setTipo(v);
              setMarca("");
            }}
            opciones={[
              { valor: "PHONE", texto: "Celular", icono: Smartphone },
              { valor: "TABLET", texto: "Tablet", icono: Tablet },
            ]}
          />
          <div role="radiogroup" aria-labelledby="etiqueta-marca" aria-invalid={!marca && !!campos.deviceBrand} tabIndex={-1} className="outline-none">
            <p id="etiqueta-marca" className="text-[15px] font-medium">
              Marca
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[...MARCAS[tipo], OTRA].map((m) => (
                <label
                  key={m}
                  className="presionable flex h-11 cursor-pointer items-center rounded-full border border-linea bg-superficie px-4.5 text-[16px] font-medium has-checked:border-tinta has-checked:bg-tinta has-checked:text-lienzo has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                >
                  <input type="radio" name="marca" value={m} checked={marca === m} onChange={() => {
                      setMarca(m);
                      conError("deviceBrand").onCorregir();
                    }} className="sr-only" />
                  {m}
                </label>
              ))}
            </div>
            {!marca && <MensajeError texto={campos.deviceBrand} />}
          </div>
          {marca === OTRA && <Campo etiqueta="¿Qué marca?" valor={otraMarca} onCambio={setOtraMarca} {...conError("deviceBrand")} maxLength={40} />}
          <Campo
            etiqueta="Modelo"
            valor={modelo}
            onCambio={setModelo}
            {...conError("deviceModel")}
            maxLength={60}
            placeholder={`Ej.: ${EJEMPLO_MODELO[marcaFinal] ?? (tipo === "PHONE" ? "Galaxy A54" : "Galaxy Tab A9")}`}
            ayuda="Lo encontrás en Ajustes, en “Acerca del dispositivo”."
          />
        </fieldset>

        <fieldset>
          <legend className={LEYENDA}>¿Qué hay que arreglar?</legend>
          <p className="mt-1 text-[15px] text-tinta-suave">Marcá todo lo que necesites. El presupuesto se arma solo.</p>
          <div className="mt-4 overflow-hidden rounded-tarjeta border border-linea bg-superficie">
            {trabajos.map((t, i) => (
              <Trabajo
                key={t.id}
                marcado={elegidos.has(t.id)}
                invalido={i === 0 && !!campos.services}
                onAlternar={() => alternar(t.id)}
                nombre={t.name}
                detalle={t.description}
                precio={formatearPesos(t.priceCents)}
              />
            ))}
            <Trabajo
              marcado={diagnostico}
              invalido={false}
              onAlternar={() => {
                setDiagnostico(!diagnostico);
                conError("services").onCorregir();
                setElegidos(new Set());
              }}
              nombre="No sé qué tiene"
              detalle={`Lo revisamos y te pasamos el precio antes de reparar.${negocio.diagnosisFeeCents ? ` El diagnóstico cuesta ${formatearPesos(negocio.diagnosisFeeCents)} y, si hacés el arreglo, no lo pagás.` : ""}`}
              precio="A revisar"
            />
          </div>
          <MensajeError texto={!diagnostico && seleccion.length === 0 ? campos.services : undefined} />
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className={`${LEYENDA} mb-3`}>Contanos qué le pasa</legend>
          <Campo etiqueta="Falla" valor={falla} onCambio={setFalla} {...conError("fault")} maxLength={200} placeholder="Se cayó y la pantalla no responde" />
          <Campo
            etiqueta="Más información"
            opcional
            valor={detalles}
            onCambio={setDetalles}
            {...conError("details")}
            maxLength={500}
            renglones={3}
            placeholder="Desde cuándo falla, si se mojó, si ya lo abrieron antes…"
            ayuda="No escribas acá tu PIN ni tus contraseñas."
          />
        </fieldset>

        <fieldset>
          <legend className={LEYENDA}>¿Cómo nos llega?</legend>
          {negocio.deliveryEnabled ? (
            <div className="mt-3">
              <Segmentado
                nombre="ingreso"
                valor={ingreso}
                onCambio={(v) => {
                  setIngreso(v);
                  // Al cambiar cómo llega, los errores de la dirección ya no corresponden.
                  ["address.street", "address.neighborhood", "address.reference"].forEach((c) => conError(c).onCorregir());
                }}
                opciones={[
                  { valor: "DROP_OFF", texto: "Lo llevo", detalle: "Al local", icono: Store },
                  { valor: "HOME_PICKUP", texto: "Lo buscan", detalle: tarifa.desde !== tarifa.hasta ? "Según tu barrio" : tarifa.desde ? `+ ${formatearPesos(tarifa.desde)}` : "Sin cargo", icono: Bike },
                ]}
              />
            </div>
          ) : (
            <p className="mt-2 text-[16px]">Lo traés al local.</p>
          )}
          {ingreso === "DROP_OFF" ? (
            negocio.address && <p className="mt-3 text-[15px] text-tinta-suave">{negocio.address}</p>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {zonas.length > 0 ? (
                <div>
                  <CampoBarrio
                    zonas={zonas}
                    barrio={datos.neighborhood}
                    onCambiar={(barrio) => {
                      cambiar("neighborhood")(barrio);
                      conError("address.neighborhood").onCorregir();
                    }}
                    whatsapp={negocio.whatsappE164}
                    className={CAMPO}
                    invalido={!!campos["address.neighborhood"]}
                    idError="error-barrio"
                  />
                  <MensajeError id="error-barrio" texto={campos["address.neighborhood"]} />
                </div>
              ) : (
                <Campo etiqueta="Barrio" valor={datos.neighborhood} onCambio={cambiar("neighborhood")} {...conError("address.neighborhood")} maxLength={60} autoComplete="address-level3" />
              )}
              <Campo etiqueta="Dirección" valor={datos.street} onCambio={cambiar("street")} {...conError("address.street")} maxLength={80} autoComplete="address-line1" placeholder="Manzana 5, casa 12" />
              <Campo etiqueta="Referencia" opcional valor={datos.reference} onCambio={cambiar("reference")} {...conError("address.reference")} maxLength={120} placeholder="Portón negro, frente a la plaza" />
              <p className="text-[15px] text-tinta-suave">El local te escribe para acordar el día y el horario.</p>
            </div>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className={`${LEYENDA} mb-3`}>Tus datos</legend>
          <Campo etiqueta="Nombre" valor={datos.name} onCambio={cambiar("name")} {...conError("customer.name")} maxLength={80} autoComplete="name" />
          <Campo etiqueta="Celular" valor={datos.phone} onCambio={cambiar("phone")} {...conError("customer.phone")} maxLength={30} autoComplete="tel" tipo="tel" placeholder="381 555 1234" ayuda="Uno donde podamos escribirte mientras reparamos el equipo." />
        </fieldset>

        <p className="text-[14px] leading-relaxed text-tinta-suave">
          El presupuesto es estimado: si al revisar el equipo hace falta otro arreglo, {negocio.name} te consulta antes.{negocio.repairWarrantyDays > 0 && ` Las reparaciones tienen ${negocio.repairWarrantyDays} días de garantía desde la entrega.`} Tus datos los recibe solo el local.
        </p>
      </form>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-lienzo px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-2xl">
          {error && (
            <p role="alert" className="mb-3 rounded-tarjeta border border-red-600/40 bg-red-50 px-4 py-2.5 text-[15px] text-red-900">
              {error.fields ? "Falta completar algunos datos: están marcados en rojo." : error.message}
            </p>
          )}
          {negocio.acceptingOrders ? (
            <button type="submit" form="reparacion" disabled={enviando} className={BOTON_PRINCIPAL}>
              <span>{enviando ? "Enviando…" : "Pedir reparación"}</span>
              <span className="tabular-nums" aria-live="polite">
                {diagnostico ? (retiro ? `${formatearPesos(retiro)} + arreglo` : "A revisar") : total > 0 ? formatearPesos(total) : ""}
              </span>
            </button>
          ) : (
            <p className="py-2 text-center text-[15px]">{negocio.pauseMessage ?? "Ahora no estamos tomando solicitudes."}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function MensajeError({ texto, id }: { texto?: string; id?: string }) {
  return texto ? (
    <p id={id} className="mt-1.5 text-[15px] text-red-700 oscuro:text-red-400">
      {texto}
    </p>
  ) : null;
}

function Campo(p: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  error?: string;
  onCorregir: () => void;
  maxLength: number;
  opcional?: boolean;
  ayuda?: string;
  placeholder?: string;
  autoComplete?: string;
  tipo?: "tel";
  renglones?: number;
}) {
  const id = `campo-${p.etiqueta.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const comunes = {
    id,
    value: p.valor,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      p.onCambio(e.target.value);
      p.onCorregir();
    },
    maxLength: p.maxLength,
    placeholder: p.placeholder,
    autoComplete: p.autoComplete ?? "off",
    "aria-invalid": !!p.error,
    "aria-describedby": p.error ? `${id}-error` : p.ayuda ? `${id}-ayuda` : undefined,
  };
  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-medium">
        {p.etiqueta}
      </label>
      {p.opcional && <span className="ml-2 text-[15px] text-tinta-suave">Opcional</span>}
      {p.renglones ? <textarea {...comunes} rows={p.renglones} className={`${CAMPO} h-auto resize-none py-3`} /> : <input {...comunes} type={p.tipo ?? "text"} className={CAMPO} />}
      <MensajeError id={`${id}-error`} texto={p.error} />
      {p.ayuda && !p.error && (
        <p id={`${id}-ayuda`} className="mt-1.5 text-[14px] text-tinta-suave">
          {p.ayuda}
        </p>
      )}
    </div>
  );
}

/** Dos opciones con el fondo que se desliza hacia la elegida. */
function Segmentado<T extends string>({ nombre, valor, onCambio, opciones }: { nombre: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; texto: string; detalle?: string; icono: LucideIcon }[] }) {
  return (
    <div className="relative grid grid-cols-2 rounded-tarjeta bg-realce p-1">
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-[calc(var(--m-radio)-0.25rem)] bg-superficie shadow-[0_1px_3px_rgb(0_0_0/0.14)] transition-transform duration-300 ease-salida ${valor === opciones[1].valor ? "translate-x-full" : ""}`}
      />
      {opciones.map(({ valor: v, texto, detalle, icono: Icono }): ReactNode => (
        <label key={v} className={`relative flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-[calc(var(--m-radio)-0.25rem)] px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-tinta ${v === valor ? "text-tinta" : "text-tinta-suave"}`}>
          <input type="radio" name={nombre} value={v} checked={v === valor} onChange={() => onCambio(v)} className="sr-only" />
          <Icono className="size-5 shrink-0" aria-hidden />
          <span className="flex flex-col leading-tight">
            <span className="text-[16px] font-semibold">{texto}</span>
            {detalle && <span className="text-[14px] text-tinta-suave">{detalle}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

function Trabajo({ marcado, invalido, onAlternar, nombre, detalle, precio }: { marcado: boolean; invalido: boolean; onAlternar: () => void; nombre: string; detalle: string | null; precio: string }) {
  return (
    <label className={`flex min-h-16 cursor-pointer items-center gap-3.5 px-4 py-3 transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-tinta [&+&]:border-t [&+&]:border-linea ${marcado ? "bg-realce" : ""}`}>
      <input type="checkbox" checked={marcado} onChange={onAlternar} aria-invalid={invalido} className="sr-only" />
      <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-[0.4rem] border-[1.5px] transition-colors duration-150 ${marcado ? "border-tinta bg-tinta text-lienzo" : "border-tinta/40"}`}>
        <Check className={`size-4 transition-[transform,opacity] duration-200 ease-salida ${marcado ? "" : "scale-50 opacity-0"}`} strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-[16px] font-medium">{nombre}</span>
        {detalle && <span className="block text-[14px] text-tinta-suave">{detalle}</span>}
      </span>
      <span className="shrink-0 text-[16px] font-semibold tabular-nums">{precio}</span>
    </label>
  );
}
