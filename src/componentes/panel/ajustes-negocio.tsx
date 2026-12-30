"use client";

import { BookOpen, ExternalLink, MapPin, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ElegirUbicacion } from "@/componentes/mapa/elegir-ubicacion";
import { useHidratado } from "@/componentes/use-hidratado";
import { textoSobre } from "@/lib/color";
import { formatearPesos, pesosACentavos } from "@/lib/dinero";
import { ubicacionDe } from "@/lib/ubicacion";
import { DESCRIPCION_ESTILO, ESTILOS_MENU, type EstiloMenu } from "@/modulos/menu/estilos";
import { horaAMinutos, minutosAHora } from "@/modulos/negocio/horarios";
import { claveBarrio } from "@/modulos/pedidos/envio";
import { ErrorApi, llamarApi } from "./api";
import { SubirFoto } from "./subir-foto";

/**
 * Configuración del negocio (RF-034, RF-035) en tres secciones que se guardan por separado. Cada
 * una se muestra en modo lectura si el rol no la puede editar; el servidor lo vuelve a verificar.
 */

export type AjustesEditables = {
  slug: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  whatsappE164: string | null;
  whatsappOrders: boolean;
  repairsEnabled: boolean;
  diagnosisFeeCents: number;
  repairWarrantyDays: number;
  logoUrl: string | null;
  primaryColor: string;
  showPhotos: boolean;
  showDescriptions: boolean;
  menuStyle: EstiloMenu;
  deliveryEnabled: boolean;
  deliveryFeeCents: number;
  deliveryZones: { id: string; name: string; feeCents: number }[];
  minOrderCents: number;
  acceptCash: boolean;
  acceptTransfer: boolean;
  transferAlias: string | null;
  transferHolder: string | null;
  autoConfirm: boolean;
  pendingAlertMinutes: number;
  openingHours: { weekday: number; opensMin: number; closesMin: number }[];
  puede: { datos: boolean; horarios: boolean; envioYPagos: boolean };
};

const CAMPO = "h-12 w-full rounded-tarjeta border border-linea bg-superficie px-4 disabled:bg-realce disabled:text-tinta-suave";
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
// La semana arranca el lunes, como la piensa un local.
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

/** Dónde abre el mapa si el local todavía no marcó su punto: San Miguel de Tucumán. */
const CENTRO_INICIAL = { lat: -26.8304, lng: -65.2038 };

const pesos = (centavos: number) => (centavos ? String(centavos / 100).replace(".", ",") : "0");

/** Estado de envío de una sección: errores por campo (sin el prefijo de la sección) y mensaje general. */
function useSeccion(seccion: "datos" | "horarios" | "envioYPagos") {
  const router = useRouter();
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(valor: unknown) {
    setEnviando(true);
    setErrores({});
    setMensaje(null);
    try {
      await llamarApi("PATCH", "/api/v1/admin/settings", { [seccion]: valor });
      setMensaje({ tipo: "ok", texto: "Guardado. El menú ya muestra los cambios." });
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi) {
        const prefijo = `${seccion}.`;
        setErrores(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k.startsWith(prefijo) ? k.slice(prefijo.length) : k, v])));
        setMensaje({ tipo: "error", texto: err.message });
      } else setMensaje({ tipo: "error", texto: "Ocurrió un error." });
    } finally {
      setEnviando(false);
    }
  }

  const error = (clave: string) => errores[clave] && <p className="mt-1 text-sm text-red-700">{errores[clave]}</p>;
  return { guardar, error, mensaje, enviando, setErrores };
}

function Seccion(props: {
  titulo: string;
  detalle: string;
  editable: boolean;
  /** Quién la puede cambiar, para explicarlo cuando el rol no alcanza. */
  quien: string;
  enviando: boolean;
  mensaje: { tipo: "ok" | "error"; texto: string } | null;
  onGuardar: () => void;
  children: React.ReactNode;
}) {
  const hidratado = useHidratado();
  return (
    <form
      method="post"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        props.onGuardar();
      }}
      className="rounded-tarjeta border border-linea bg-superficie p-4 sm:p-5"
    >
      <h2 className="titulo text-[1.35rem]">{props.titulo}</h2>
      <p className="mt-0.5 text-sm text-tinta-suave">{props.editable ? props.detalle : `${props.detalle} Lo puede cambiar ${props.quien}.`}</p>
      <fieldset disabled={!props.editable} className="mt-4 flex flex-col gap-4">
        {props.children}
      </fieldset>
      {props.mensaje && (
        <p role={props.mensaje.tipo === "error" ? "alert" : "status"} className={`mt-4 rounded-tarjeta px-4 py-3 text-sm ${props.mensaje.tipo === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
          {props.mensaje.texto}
        </p>
      )}
      {props.editable && (
        <button type="submit" disabled={props.enviando || !hidratado} className="mt-4 h-12 w-full rounded-full bg-acento px-6 font-semibold text-sobre-acento disabled:opacity-50 sm:w-auto">
          {props.enviando ? "Guardando…" : "Guardar"}
        </button>
      )}
    </form>
  );
}

function Interruptor({ checked, onChange, children, detalle }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; detalle?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--primary)]" />
      <span>
        {children}
        {detalle && <span className="block text-sm text-tinta-suave">{detalle}</span>}
      </span>
    </label>
  );
}

export function AjustesNegocio({ ajustes }: { ajustes: AjustesEditables }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <a href={`/${ajustes.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-realce px-4 text-sm font-medium text-tinta">
          <ExternalLink className="size-4" aria-hidden />
          Ver el menú como cliente
        </a>
        <a href="/ayuda" target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-realce px-4 text-sm font-medium text-tinta">
          <BookOpen className="size-4" aria-hidden />
          Manual de uso
        </a>
      </div>
      <SeccionDatos ajustes={ajustes} />
      <SeccionHorarios ajustes={ajustes} />
      <SeccionEnvioYPagos ajustes={ajustes} />
    </div>
  );
}

function SeccionDatos({ ajustes }: { ajustes: AjustesEditables }) {
  const s = useSeccion("datos");
  const [name, setName] = useState(ajustes.name);
  const [address, setAddress] = useState(ajustes.address ?? "");
  const [location, setLocation] = useState(() => ubicacionDe(ajustes.latitude, ajustes.longitude));
  const [mapaAbierto, setMapaAbierto] = useState(false);
  const [whatsapp, setWhatsapp] = useState(ajustes.whatsappE164 ?? "");
  const [whatsappOrders, setWhatsappOrders] = useState(ajustes.whatsappOrders);
  const [repairsEnabled, setRepairsEnabled] = useState(ajustes.repairsEnabled);
  const [diagnostico, setDiagnostico] = useState(pesos(ajustes.diagnosisFeeCents));
  const [garantia, setGarantia] = useState(String(ajustes.repairWarrantyDays));
  const [logoUrl, setLogoUrl] = useState(ajustes.logoUrl);
  const [primaryColor, setPrimaryColor] = useState(ajustes.primaryColor);
  const [showPhotos, setShowPhotos] = useState(ajustes.showPhotos);
  const [showDescriptions, setShowDescriptions] = useState(ajustes.showDescriptions);
  const [menuStyle, setMenuStyle] = useState(ajustes.menuStyle);

  function guardar() {
    const diagnosisFeeCents = pesosACentavos(diagnostico || "0");
    if (diagnosisFeeCents === null) return s.setErrores({ diagnosisFeeCents: "Ingresá un importe, por ejemplo 10.000." });
    s.guardar({
      name,
      address: address || null,
      location,
      whatsapp: whatsapp || null,
      whatsappOrders,
      repairsEnabled,
      ...(repairsEnabled && { diagnosisFeeCents, repairWarrantyDays: Number(garantia) || 0 }),
      logoUrl,
      primaryColor,
      showPhotos,
      showDescriptions,
      menuStyle,
    });
  }

  return (
    <Seccion
      titulo="Datos del local"
      detalle="Lo que ve el cliente arriba del menú."
      editable={ajustes.puede.datos}
      quien="el encargado o el dueño"
      enviando={s.enviando}
      mensaje={s.mensaje}
      onGuardar={guardar}
    >
      <label className="block">
        <span className="font-medium">Nombre</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={`mt-1 ${CAMPO}`} />
        {s.error("name")}
      </label>
      <label className="block">
        <span className="font-medium">Dirección</span>
        <span className="ml-2 text-sm text-tinta-suave">Opcional, para el retiro</span>
        <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} className={`mt-1 ${CAMPO}`} />
        {s.error("address")}
      </label>
      <div>
        <button type="button" onClick={() => setMapaAbierto(true)} className="inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 text-sm font-medium disabled:opacity-50">
          <MapPin className="size-4" aria-hidden />
          {location ? "Local marcado en el mapa: cambiar" : "Marcar el local en el mapa"}
        </button>
        <p className="mt-1.5 text-sm text-tinta-suave">Con el local marcado, en los envíos el cliente puede poner un pin en su casa y vos lo ves en el pedido.</p>
        {s.error("location")}
        {mapaAbierto && (
          <ElegirUbicacion
            titulo="¿Dónde está el local?"
            ayuda="Tocá el mapa para poner el pin. Podés arrastrarlo."
            centro={location ?? CENTRO_INICIAL}
            valor={location}
            onGuardar={(punto) => {
              setLocation(punto);
              setMapaAbierto(false);
            }}
            onCerrar={() => setMapaAbierto(false)}
          />
        )}
      </div>
      <label className="block">
        <span className="font-medium">WhatsApp del local</span>
        <span className="ml-2 text-sm text-tinta-suave">Opcional</span>
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" autoComplete="off" placeholder="381 555 1234" className={`mt-1 ${CAMPO}`} />
        {s.error("whatsapp")}
      </label>
      <Interruptor
        checked={whatsappOrders}
        onChange={setWhatsappOrders}
        detalle="Al confirmar, al cliente se le abre tu chat con el pedido ya escrito y solo toca enviar. A este panel te llega igual, aunque no lo envíe."
      >
        Recibir los pedidos también por WhatsApp
      </Interruptor>
      <Interruptor
        checked={repairsEnabled}
        onChange={setRepairsEnabled}
        detalle="El cliente puede pedir una reparación con el presupuesto a la vista, y en el panel aparece la sección Taller."
      >
        Ofrecer servicio técnico
      </Interruptor>
      {repairsEnabled && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="font-medium">Costo del diagnóstico</span>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-tinta-suave">$</span>
              <input value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} inputMode="decimal" className={`${CAMPO} pl-8`} />
            </div>
            <p className="mt-1 text-sm text-tinta-suave">Si el cliente no sabe qué tiene el equipo. Se cobra solo si no hace el arreglo. En 0, la revisión es gratis.</p>
            {s.error("diagnosisFeeCents")}
          </label>
          <label className="block">
            <span className="font-medium">Garantía de las reparaciones</span>
            <div className="mt-1 flex items-center gap-2">
              <input value={garantia} onChange={(e) => setGarantia(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={`${CAMPO} !w-24`} />
              <span>días desde la entrega</span>
            </div>
            <p className="mt-1 text-sm text-tinta-suave">El cliente la ve en el seguimiento. En 0 no se informa.</p>
            {s.error("repairWarrantyDays")}
          </label>
        </div>
      )}
      <div>
        <span className="font-medium">Logo</span>
        <span className="ml-2 text-sm text-tinta-suave">Opcional</span>
        <div className="mt-2">{ajustes.puede.datos ? <SubirFoto url={logoUrl} onCambio={setLogoUrl} /> : logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa del logo subido
            <img src={logoUrl} alt="Logo del local" className="size-20 rounded-tarjeta object-cover" />
          ) : <p className="text-sm text-tinta-suave">Sin logo</p>}</div>
        {s.error("logoUrl")}
      </div>
      <fieldset>
        <legend className="font-medium">Estilo del menú</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ESTILOS_MENU.map((estilo) => (
            <label
              key={estilo}
              className={`flex cursor-pointer flex-col gap-2 rounded-tarjeta border-2 p-3 has-[:disabled]:cursor-default ${menuStyle === estilo ? "border-acento" : "border-linea"}`}
            >
              <input type="radio" name="menuStyle" value={estilo} checked={menuStyle === estilo} onChange={() => setMenuStyle(estilo)} className="sr-only" />
              <MuestraEstilo estilo={estilo} color={primaryColor} />
              <span className="font-medium">{DESCRIPCION_ESTILO[estilo].nombre}</span>
              <span className="text-sm text-tinta-suave">{DESCRIPCION_ESTILO[estilo].para}</span>
            </label>
          ))}
        </div>
        {s.error("menuStyle")}
      </fieldset>
      <label className="flex items-center gap-3">
        <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-12 w-16 cursor-pointer rounded-tarjeta border border-linea bg-superficie p-1" />
        <span>
          <span className="font-medium">Color principal</span>
          <span className="block text-sm text-tinta-suave">Botones y detalles del menú. El texto encima se ajusta solo para que se lea.</span>
        </span>
      </label>
      {s.error("primaryColor")}
      <Interruptor checked={showPhotos} onChange={setShowPhotos}>
        Mostrar fotos en el menú
      </Interruptor>
      <Interruptor checked={showDescriptions} onChange={setShowDescriptions}>
        Mostrar descripciones en el menú
      </Interruptor>
    </Seccion>
  );
}

/** Miniatura de cada estilo: fondo, tipografía y un renglón de la carta con el color del local. */
function MuestraEstilo({ estilo, color }: { estilo: EstiloMenu; color: string }) {
  const fondo = { NOCTURNO: "bg-[#14110f] text-[#f3ece4]", MANTEL: "bg-[#f7f1e6] text-[#2a211b]", MOSTRADOR: "bg-[#fbf3ea] text-[#3b2a20]", CARAMELO: "border border-[#eee1f2] bg-gradient-to-b from-[#fde7f1] to-white text-[#33204a]", PLANCHA: "bg-[radial-gradient(circle_at_80%_120%,#6b2e1d,#1b1511_70%)] text-[#f7ecd9]", BANCO: "bg-[#1f6288] text-white [background-image:linear-gradient(#ffffff1f_1px,transparent_1px),linear-gradient(90deg,#ffffff1f_1px,transparent_1px)] [background-size:12px_12px]", HORNO: "bg-[#b92b1c] text-white", BARRA: "bg-[#dda35e] text-[#2b170d]", VEREDA: "bg-[#1f4a5a] text-white" }[estilo];
  return (
    <span aria-hidden className={`flex h-20 flex-col justify-between rounded-tarjeta p-3 ${fondo}`}>
      <span className={estilo === "PLANCHA" ? "font-[family-name:var(--fuente-bowlby)] text-[#ffb3c0] [text-shadow:0_0_8px_#ff5470]" : estilo === "HORNO" ? "font-[family-name:var(--fuente-alfa)]" : estilo === "BARRA" ? "font-[family-name:var(--fuente-caprasimo)] text-lg" : estilo === "VEREDA" ? "font-[family-name:var(--fuente-schibsted)] font-bold" : estilo === "NOCTURNO" ? "font-bold uppercase tracking-tight" : estilo === "MANTEL" ? "font-serif text-lg italic" : "font-semibold"}>
        {DESCRIPCION_ESTILO[estilo].nombre}
      </span>
      <span className="flex items-center gap-2 text-xs">
        <span className={estilo === "MANTEL" ? "flex-1 border-b border-dotted border-current opacity-40" : "flex-1"} />
        <span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: color, color: textoSobre(color) }}>
          $ 9.500
        </span>
      </span>
    </span>
  );
}

type FranjaTexto = { clave: number; weekday: number; abre: string; cierra: string };
let siguienteClave = 0;

function SeccionHorarios({ ajustes }: { ajustes: AjustesEditables }) {
  const s = useSeccion("horarios");
  const [franjas, setFranjas] = useState<FranjaTexto[]>(() =>
    ajustes.openingHours.map((f) => ({ clave: siguienteClave++, weekday: f.weekday, abre: minutosAHora(f.opensMin), cierra: minutosAHora(f.closesMin) })),
  );
  const [errorLocal, setErrorLocal] = useState("");

  const cambiar = (clave: number, cambio: Partial<FranjaTexto>) => setFranjas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  function guardar() {
    setErrorLocal("");
    const datos = [];
    for (const f of franjas) {
      const opensMin = horaAMinutos(f.abre);
      const closesMin = horaAMinutos(f.cierra);
      if (opensMin === null || closesMin === null) return setErrorLocal(`${DIAS[f.weekday]}: completá la hora de apertura y de cierre.`);
      if (opensMin === closesMin) return setErrorLocal(`${DIAS[f.weekday]}: la apertura y el cierre no pueden ser iguales.`);
      datos.push({ weekday: f.weekday, opensMin, closesMin });
    }
    s.guardar(datos);
  }

  return (
    <Seccion
      titulo="Horarios"
      detalle="Fuera de horario el menú se puede ver pero no recibe pedidos. Un cierre antes de la apertura termina al día siguiente (ej. 20:00 a 01:00)."
      editable={ajustes.puede.horarios}
      quien="el encargado o el dueño"
      enviando={s.enviando}
      mensaje={errorLocal ? { tipo: "error", texto: errorLocal } : s.mensaje}
      onGuardar={guardar}
    >
      <ul className="divide-y divide-linea">
        {ORDEN_DIAS.map((dia) => {
          const delDia = franjas.filter((f) => f.weekday === dia);
          return (
            <li key={dia} className="py-3 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{DIAS[dia]}</span>
                {delDia.length === 0 && <span className="text-sm text-tinta-suave">Cerrado</span>}
              </div>
              {delDia.map((f) => (
                <div key={f.clave} className="mt-2 flex items-center gap-2">
                  <input type="time" aria-label={`${DIAS[dia]}, abre`} value={f.abre} onChange={(e) => cambiar(f.clave, { abre: e.target.value })} className={`${CAMPO} min-w-0`} />
                  <span className="text-tinta-suave">a</span>
                  <input type="time" aria-label={`${DIAS[dia]}, cierra`} value={f.cierra} onChange={(e) => cambiar(f.clave, { cierra: e.target.value })} className={`${CAMPO} min-w-0`} />
                  <button type="button" aria-label={`Quitar franja del ${DIAS[dia].toLowerCase()}`} onClick={() => setFranjas((fs) => fs.filter((x) => x.clave !== f.clave))} className="grid size-11 shrink-0 place-items-center rounded-full text-tinta-suave hover:bg-realce">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setFranjas((fs) => [...fs, { clave: siguienteClave++, weekday: dia, abre: delDia.length ? "20:00" : "11:00", cierra: delDia.length ? "23:30" : "15:00" }])}
                className="mt-2 inline-flex h-11 items-center gap-1 rounded-full px-3 text-sm font-medium text-tinta hover:bg-realce"
              >
                <Plus className="size-4" aria-hidden />
                {delDia.length ? "Agregar otro turno" : "Agregar horario"}
              </button>
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}

type ZonaEditada = { clave: string; id?: string; name: string; costo: string };
const zonaVacia = (): ZonaEditada => ({ clave: crypto.randomUUID(), name: "", costo: "" });

/** Barrios a los que llega el local, cada uno con su costo. El cliente elige de esta lista. */
function Barrios({ zonas, onCambio, error }: { zonas: ZonaEditada[]; onCambio: (zonas: ZonaEditada[]) => void; error: (clave: string) => React.ReactNode }) {
  const editar = (i: number, cambio: Partial<ZonaEditada>) => onCambio(zonas.map((z, n) => (n === i ? { ...z, ...cambio } : z)));
  return (
    <div className="mt-1">
      <p className="text-sm text-tinta-suave">El cliente elige su barrio de esta lista. A los que no estén, no se les puede enviar. Costo 0 = envío gratis.</p>
      <ul className="mt-2 flex flex-col gap-2">
        {zonas.map((z, i) => (
          <li key={z.clave}>
            <div className="flex items-center gap-2">
              <input value={z.name} onChange={(e) => editar(i, { name: e.target.value })} maxLength={60} placeholder="Barrio" aria-label={`Barrio ${i + 1}`} className={`${CAMPO} min-w-0 flex-1`} />
              <div className="relative w-32 shrink-0">
                <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-tinta-suave">$</span>
                <input value={z.costo} onChange={(e) => editar(i, { costo: e.target.value })} inputMode="decimal" placeholder="0" aria-label={`Costo de envío a ${z.name || `barrio ${i + 1}`}`} className={`${CAMPO} !pl-7 !pr-2`} />
              </div>
              <button type="button" onClick={() => onCambio(zonas.filter((_, n) => n !== i))} aria-label={`Quitar ${z.name || `barrio ${i + 1}`}`} className="grid size-11 shrink-0 place-items-center rounded-full text-tinta-suave hover:bg-realce">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
            {error(`deliveryZones.${i}.name`)}
            {error(`deliveryZones.${i}.feeCents`)}
          </li>
        ))}
      </ul>
      {error("deliveryZones")}
      <button type="button" onClick={() => onCambio([...zonas, zonaVacia()])} className="mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-linea px-4 text-sm font-medium">
        <Plus className="size-4" aria-hidden />
        Agregar barrio
      </button>
    </div>
  );
}

function SeccionEnvioYPagos({ ajustes }: { ajustes: AjustesEditables }) {
  const s = useSeccion("envioYPagos");
  const [deliveryEnabled, setDelivery] = useState(ajustes.deliveryEnabled);
  const [envio, setEnvio] = useState(pesos(ajustes.deliveryFeeCents));
  const [porBarrio, setPorBarrio] = useState(ajustes.deliveryZones.length > 0);
  const [zonas, setZonas] = useState<ZonaEditada[]>(() => (ajustes.deliveryZones.length ? ajustes.deliveryZones.map((z) => ({ clave: z.id, id: z.id, name: z.name, costo: pesos(z.feeCents) })) : [zonaVacia()]));
  const [minimo, setMinimo] = useState(pesos(ajustes.minOrderCents));
  const [acceptCash, setCash] = useState(ajustes.acceptCash);
  const [acceptTransfer, setTransfer] = useState(ajustes.acceptTransfer);
  const [transferAlias, setAlias] = useState(ajustes.transferAlias ?? "");
  const [transferHolder, setHolder] = useState(ajustes.transferHolder ?? "");
  const [autoConfirm, setAuto] = useState(ajustes.autoConfirm);
  const [alerta, setAlerta] = useState(String(ajustes.pendingAlertMinutes));

  const envioCents = pesosACentavos(envio || "0");
  const minimoCents = pesosACentavos(minimo || "0");

  /** Un barrio recién guardado sigue siendo el mismo al volver a guardar, sin recargar la página. */
  const conId = (z: ZonaEditada) => {
    const id = z.id ?? ajustes.deliveryZones.find((g) => claveBarrio(g.name) === claveBarrio(z.name) && zonas.every((otra) => otra.id !== g.id))?.id;
    return id ? { id } : {};
  };

  function guardar() {
    const conZonas = deliveryEnabled && porBarrio;
    const costos = zonas.map((z) => pesosACentavos(z.costo || "0"));
    if (conZonas && (zonas.length === 0 || costos.includes(null))) {
      s.setErrores(zonas.length === 0 ? { deliveryZones: "Agregá al menos un barrio." } : Object.fromEntries(costos.flatMap((c, i) => (c === null ? [[`deliveryZones.${i}.feeCents`, "Ingresá un importe, por ejemplo 1.500."]] : []))));
      return;
    }
    if (envioCents === null || minimoCents === null) {
      s.setErrores({ ...(envioCents === null && { deliveryFeeCents: "Ingresá un importe, por ejemplo 1.500." }), ...(minimoCents === null && { minOrderCents: "Ingresá un importe, por ejemplo 5.000." }) });
      return;
    }
    s.guardar({
      deliveryEnabled,
      deliveryFeeCents: envioCents,
      // Con el delivery apagado, la lista queda guardada para cuando lo prenda.
      ...(deliveryEnabled && { deliveryZones: conZonas ? zonas.map((z, i) => ({ ...conId(z), name: z.name, feeCents: costos[i]! })) : [] }),
      minOrderCents: minimoCents,
      acceptCash,
      acceptTransfer,
      transferAlias: transferAlias || null,
      transferHolder: transferHolder || null,
      autoConfirm,
      pendingAlertMinutes: Number(alerta) || 0,
    });
  }

  return (
    <Seccion titulo="Envío y pagos" detalle="Cambia el total que paga el cliente." editable={ajustes.puede.envioYPagos} quien="solo el dueño" enviando={s.enviando} mensaje={s.mensaje} onGuardar={guardar}>
      <Interruptor checked={deliveryEnabled} onChange={setDelivery} detalle="Si está apagado, el cliente solo puede retirar.">
        Hacer delivery
      </Interruptor>
      {deliveryEnabled && (
        <fieldset>
          <legend className="font-medium">¿Cuánto cobrás el envío?</legend>
          <div className="mt-1 flex flex-wrap gap-x-6">
            {[
              { valor: false, texto: "Lo mismo para todos" },
              { valor: true, texto: "Según el barrio" },
            ].map(({ valor, texto }) => (
              <label key={texto} className="flex min-h-12 cursor-pointer items-center gap-3">
                <input type="radio" name="envio" checked={porBarrio === valor} onChange={() => setPorBarrio(valor)} className="size-5 accent-[var(--primary)]" />
                {texto}
              </label>
            ))}
          </div>
          {!porBarrio && ajustes.deliveryZones.length > 0 && <p className="text-sm text-amber-800">Al guardar se borra la lista de barrios.</p>}
          {porBarrio && <p className="text-sm text-tinta-suave">Si cargás una sola zona, el cliente la ve como tu cobertura y escribe su barrio.</p>}
          {porBarrio && <Barrios zonas={zonas} onCambio={setZonas} error={s.error} />}
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {deliveryEnabled && !porBarrio && (
          <label className="block">
            <span className="font-medium">Costo de envío</span>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-tinta-suave">$</span>
              <input value={envio} onChange={(e) => setEnvio(e.target.value)} inputMode="decimal" className={`${CAMPO} pl-8`} />
            </div>
            {envioCents !== null && <p className="mt-1 text-sm text-tinta-suave">{envioCents ? formatearPesos(envioCents) : "Envío gratis"}</p>}
            {s.error("deliveryFeeCents")}
          </label>
        )}
        <label className="block">
          <span className="font-medium">Pedido mínimo</span>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-tinta-suave">$</span>
            <input value={minimo} onChange={(e) => setMinimo(e.target.value)} inputMode="decimal" className={`${CAMPO} pl-8`} />
          </div>
          {minimoCents !== null && <p className="mt-1 text-sm text-tinta-suave">{minimoCents ? `${formatearPesos(minimoCents)}, sin contar el envío` : "Sin mínimo"}</p>}
          {s.error("minOrderCents")}
        </label>
      </div>

      <fieldset>
        <legend className="font-medium">Medios de pago</legend>
        <div className="mt-1">
          <Interruptor checked={acceptCash} onChange={setCash}>
            Efectivo
          </Interruptor>
          <Interruptor checked={acceptTransfer} onChange={setTransfer} detalle="El cliente ve el alias en el seguimiento del pedido.">
            Transferencia
          </Interruptor>
        </div>
        {s.error("acceptCash")}
      </fieldset>
      {acceptTransfer && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="font-medium">Alias o CBU</span>
            <input value={transferAlias} onChange={(e) => setAlias(e.target.value)} maxLength={60} autoComplete="off" className={`mt-1 ${CAMPO}`} />
            {s.error("transferAlias")}
          </label>
          <label className="block">
            <span className="font-medium">Titular</span>
            <span className="ml-2 text-sm text-tinta-suave">Opcional</span>
            <input value={transferHolder} onChange={(e) => setHolder(e.target.value)} maxLength={80} className={`mt-1 ${CAMPO}`} />
            {s.error("transferHolder")}
          </label>
        </div>
      )}

      <Interruptor checked={autoConfirm} onChange={setAuto} detalle="Los pedidos entran confirmados, sin esperar a que el local los acepte.">
        Confirmar pedidos automáticamente
      </Interruptor>
      <label className="block">
        <span className="font-medium">Avisar pedido demorado a los</span>
        <div className="mt-1 flex items-center gap-2">
          <input value={alerta} onChange={(e) => setAlerta(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={`${CAMPO} w-24`} />
          <span>minutos sin confirmar</span>
        </div>
        {s.error("pendingAlertMinutes")}
      </label>
    </Seccion>
  );
}
