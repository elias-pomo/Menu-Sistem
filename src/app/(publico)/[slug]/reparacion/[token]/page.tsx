import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SeguimientoReparacion } from "@/componentes/menu/seguimiento-reparacion";
import { AppError } from "@/lib/errores";
import { ipDeCabeceras } from "@/lib/http";
import { obtenerMenuPublico } from "@/modulos/menu";
import { obtenerSeguimientoReparacion } from "@/modulos/reparaciones";
import { CargandoMenu } from "../../cargando";

// Link privado: no se indexa ni manda el token a otros sitios.
export const metadata: Metadata = { title: "Tu reparación", robots: { index: false }, referrer: "no-referrer" };

export default function PaginaSeguimiento({ params }: PageProps<"/[slug]/reparacion/[token]">) {
  return (
    <Suspense fallback={<CargandoMenu />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/[slug]/reparacion/[token]">["params"] }) {
  await connection();
  const { slug, token } = await params;
  const ip = ipDeCabeceras(await headers());
  // Pasado el límite de fallos por IP, se ve lo mismo que con un token inexistente.
  const buscar = obtenerSeguimientoReparacion(slug, token, ip).catch((e) => (e instanceof AppError && e.code === "RATE_LIMITED" ? null : Promise.reject(e)));
  const [reparacion, menu] = await Promise.all([buscar, obtenerMenuPublico(slug)]);
  if (!reparacion || !menu) notFound();
  return <SeguimientoReparacion slug={slug} token={token} inicial={reparacion} color={menu.business.primaryColor} estilo={menu.business.menuStyle} />;
}
