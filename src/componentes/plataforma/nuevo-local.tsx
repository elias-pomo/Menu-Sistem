"use client";

import Link from "next/link";
import { useState } from "react";
import { ErrorApi, llamarApi } from "@/componentes/panel/api";
import { useHidratado } from "@/componentes/use-hidratado";
import { pesosACentavos } from "@/lib/dinero";
import { sugerirSlug } from "@/modulos/plataforma/slug";
import { ContrasenaTemporal } from "./contrasena-temporal";
import { claseBoton, claseCampo } from "./piezas";

const ESTILOS = [
  { id: "MOSTRADOR", nombre: "Mostrador", para: "Cafeterías y panaderías" },
  { id: "NOCTURNO", nombre: "Nocturno", para: "Pizzerías, hamburgueserías, bares" },
  { id: "MANTEL", nombre: "Mantel", para: "Restaurantes" },
  { id: "CARAMELO", nombre: "Caramelo", para: "Almacenes y minimarkets" },
  { id: "PLANCHA", nombre: "Plancha", para: "Hamburgueserías y lomiterías" },
  { id: "BANCO", nombre: "Banco", para: "Celulares, accesorios y servicio técnico" },
  { id: "HORNO", nombre: "Horno", para: "Pizzerías" },
  { id: "BARRA", nombre: "Barra", para: "Cafeterías y panaderías" },
  { id: "VEREDA", nombre: "Vereda", para: "Casas de comida y rotiserías" },
] as const;

const COLORES = ["#c2410c", "#b91c1c", "#15803d", "#1d4ed8", "#7c3aed", "#0f766e", "#c9aaf5", "#ca8a04"];

type Creado = { business: { id: string; slug: string; name: string }; owner: { email: string; temporaryPassword: string } };

export function NuevoLocal() {
  const hidratado = useHidratado();
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const [color, setColor] = useState(COLORES[0]!);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState<Creado | null>(null);

  if (creado) {
    return (
      <div className="mt-8 flex flex-col gap-5">
        <p className="text-lg">
          <strong className="font-semibold">{creado.business.name}</strong> ya está creado. Su menú queda en{" "}
          <a href={`/${creado.business.slug}`} target="_blank" rel="noreferrer" className="font-medium text-pf-sello underline underline-offset-2">
            /{creado.business.slug}
          </a>
          .
        </p>
        <ContrasenaTemporal email={creado.owner.email} contrasena={creado.owner.temporaryPassword} nombreLocal={creado.business.name} />
        <Link href={`/plataforma/locales/${creado.business.id}`} className={`${claseBoton} self-start`}>
          Ver la ficha del local
        </Link>
      </div>
    );
  }

  const error_ = (campo: string) =>
    errores[campo] ? (
      <span id={`error-${campo}`} className="text-sm font-medium text-pf-mal">
        {errores[campo]}
      </span>
    ) : null;
  const describe = (campo: string) => (errores[campo] ? `error-${campo}` : undefined);

  return (
    <form
      method="post"
      noValidate
      className="mt-8 flex flex-col gap-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const abono = pesosACentavos(String(d.get("abono") || "0"));
        if (abono === null) {
          setErrores({ monthlyFeeCents: "Ingresá el abono en pesos." });
          return;
        }
        setEnviando(true);
        setError("");
        setErrores({});
        try {
          setCreado(
            await llamarApi<Creado>("POST", "/api/v1/platform/businesses", {
              name: nombre,
              slug,
              menuStyle: d.get("estilo"),
              primaryColor: color,
              ownerName: d.get("dueno"),
              ownerEmail: d.get("email"),
              planName: d.get("plan"),
              monthlyFeeCents: abono,
            }),
          );
        } catch (err) {
          if (err instanceof ErrorApi) {
            setErrores(err.fields);
            setError(Object.keys(err.fields).length ? "Revisá los datos marcados." : err.message);
          } else setError("Ocurrió un error.");
          setEnviando(false);
        }
      }}
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="pf-titulo mb-3 text-xl font-semibold">El local</legend>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Nombre</span>
          <input
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              if (!slugTocado) setSlug(sugerirSlug(e.target.value));
            }}
            required
            maxLength={80}
            aria-describedby={describe("name")}
            className={claseCampo}
            placeholder="Pizzería Don Ñato"
          />
          {error_("name")}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Link del menú</span>
          <span className="flex items-center rounded-xl border border-pf-linea bg-white focus-within:border-pf-sello">
            <span className="pl-4 text-pf-suave">/</span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTocado(true);
                setSlug(e.target.value.toLowerCase());
              }}
              required
              maxLength={40}
              aria-describedby={describe("slug") ?? "ayuda-slug"}
              className="h-12 min-w-0 flex-1 rounded-xl bg-transparent pr-4 pl-0.5 outline-none"
            />
          </span>
          {error_("slug") ?? (
            <span id="ayuda-slug" className="text-sm text-pf-suave">
              Letras minúsculas, números y guiones. Después no conviene cambiarlo: es el link que comparte el local.
            </span>
          )}
        </label>
        <div className="flex flex-col gap-2">
          <span className="font-medium">Estilo del menú</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {ESTILOS.map((e, i) => (
              <label key={e.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-pf-linea bg-white px-4 py-3 has-checked:border-pf-sello has-checked:ring-2 has-checked:ring-pf-sello/20">
                <input type="radio" name="estilo" value={e.id} defaultChecked={i === 0} className="mt-1 accent-(--pf-sello)" />
                <span>
                  <span className="block font-semibold">{e.nombre}</span>
                  <span className="block text-sm text-pf-suave">{e.para}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-medium" id="titulo-color">
            Color
          </span>
          <div role="radiogroup" aria-labelledby="titulo-color" className="flex flex-wrap items-center gap-2">
            {COLORES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`size-10 rounded-full border border-black/10 ${color === c ? "ring-2 ring-pf-tinta ring-offset-2 ring-offset-pf-fondo" : ""}`}
                style={{ background: c }}
              />
            ))}
            <label className="ml-1 flex items-center gap-2 text-sm text-pf-suave">
              Otro
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-10 cursor-pointer rounded-full border border-pf-linea bg-white p-1" />
            </label>
          </div>
          <span className="text-sm text-pf-suave">El dueño puede cambiar el estilo y el color desde Ajustes.</span>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="pf-titulo mb-3 text-xl font-semibold">El dueño</legend>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Nombre</span>
          <input name="dueno" required maxLength={80} autoComplete="off" aria-describedby={describe("ownerName")} className={claseCampo} />
          {error_("ownerName")}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Email</span>
          <input name="email" type="email" required maxLength={254} autoComplete="off" aria-describedby={describe("ownerEmail")} className={claseCampo} />
          {error_("ownerEmail")}
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="pf-titulo mb-3 text-xl font-semibold">Abono</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-medium">Plan</span>
            <input name="plan" defaultValue="Básico" required maxLength={40} aria-describedby={describe("planName")} className={claseCampo} />
            {error_("planName")}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-medium">Por mes, en pesos</span>
            <input name="abono" inputMode="decimal" placeholder="25000" aria-describedby={describe("monthlyFeeCents")} className={claseCampo} />
            {error_("monthlyFeeCents")}
          </label>
        </div>
        <span className="text-sm text-pf-suave">Los pagos se registran después, desde la ficha del local.</span>
      </fieldset>

      {error && (
        <p role="alert" className="font-medium text-pf-mal">
          {error}
        </p>
      )}
      <button type="submit" disabled={enviando || !hidratado} className={`${claseBoton} h-12 self-start px-8`}>
        {enviando ? "Creando…" : "Crear local"}
      </button>
    </form>
  );
}
