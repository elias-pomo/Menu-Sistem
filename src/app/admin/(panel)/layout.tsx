import type { Metadata } from "next";
import { Suspense } from "react";
import { AnchoPanel } from "@/componentes/panel/ancho-panel";
import { BarraPanel } from "@/componentes/panel/barra-panel";
import { MarcoPanel } from "@/componentes/panel/marco-panel";
import { sesionDePagina, tieneRolMinimo } from "@/modulos/autenticacion";
import { obtenerNegocio } from "@/modulos/negocio";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel" }, robots: { index: false } };

export default function LayoutPanel({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="p-6 text-muted">Cargando…</div>}>
      <Marco>{children}</Marco>
    </Suspense>
  );
}

/** Marco del panel. La autorización real la hace cada página y cada ruta de la API. */
async function Marco({ children }: { children: React.ReactNode }) {
  const sesion = await sesionDePagina();
  const negocio = await obtenerNegocio(sesion.businessId);
  return (
    <MarcoPanel aspecto={{ estilo: negocio?.menuStyle ?? "MOSTRADOR", color: negocio?.primaryColor ?? "#c2410c", nombre: negocio?.name ?? "" }} className="pb-24 md:pb-0 md:pl-60">
      <BarraPanel negocio={negocio?.name ?? ""} slug={negocio?.slug ?? ""} usuario={sesion.name} esEncargado={tieneRolMinimo(sesion.role, "MANAGER")} repara={negocio?.repairsEnabled ?? false} />
      <AnchoPanel>
        {negocio?.suspendedAt && (
          <p role="status" className="mb-5 rounded-tarjeta border border-red-200 bg-red-50 px-4 py-3 text-red-800">
            <strong className="font-semibold">El local está suspendido.</strong> El menú se sigue viendo, pero no toma pedidos nuevos. Podés atender los que ya
            tenés. Comunicate con soporte para reactivarlo.
          </p>
        )}
        {children}
      </AnchoPanel>
    </MarcoPanel>
  );
}
