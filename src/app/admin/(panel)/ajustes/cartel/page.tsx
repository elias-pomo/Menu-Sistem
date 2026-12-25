import type { Metadata } from "next";
import qrcode from "qrcode-generator";
import { Suspense } from "react";
import { CartelQr } from "@/componentes/panel/cartel-qr";
import { SITIO } from "@/componentes/sitio/metadatos";
import { sesionDePagina } from "@/modulos/autenticacion";
import { obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: "Cartel con QR" };

export default function PaginaCartel() {
  return (
    <Suspense fallback={<p className="text-tinta-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

/** Módulos del QR como un solo trazo, con el margen de 4 módulos que piden los lectores. */
function armarQr(texto: string) {
  const qr = qrcode(0, "M");
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  let trazo = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) trazo += `M${x + 4} ${y + 4}h1v1h-1z`;
  return { lado: n + 8, trazo };
}

async function Contenido() {
  const sesion = await sesionDePagina();
  const negocio = (await obtenerNegocio(sesion.businessId))!;
  const url = `${SITIO}/${negocio.slug}`;
  return <CartelQr nombre={negocio.name} direccion={url.replace("https://", "")} qr={armarQr(url)} />;
}
