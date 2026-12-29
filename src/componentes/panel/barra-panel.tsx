"use client";

import { BarChart3, ClipboardList, ExternalLink, LogOut, Settings, Tags, UtensilsCrossed, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { llamarApi } from "./api";
import { desactivarAvisos } from "./avisos-push";

const SECCIONES = [
  { href: "/admin", nombre: "Pedidos", icono: ClipboardList, exacta: true, soloEncargado: false },
  // Solo con servicio técnico activado.
  { href: "/admin/reparaciones", nombre: "Taller", icono: Wrench, exacta: false, soloEncargado: false, soloTaller: true },
  { href: "/admin/menu", nombre: "Menú", icono: UtensilsCrossed, exacta: false, soloEncargado: false },
  { href: "/admin/metricas", nombre: "Métricas", icono: BarChart3, exacta: false, soloEncargado: true },
  { href: "/admin/ajustes", nombre: "Ajustes", icono: Settings, exacta: false, soloEncargado: false },
];

const ITEM =
  "presionable group flex h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-xs md:h-12 md:flex-row md:justify-start md:gap-3 md:rounded-tarjeta md:px-4 md:text-[15px]";
/** En el celular el color marca el ícono; en la barra lateral, todo el renglón. */
const ACTIVO = "font-semibold text-tinta md:bg-acento md:text-sobre-acento";
const INACTIVO = "text-tinta-suave md:hover:bg-realce";

/**
 * Barra inferior en celular y lateral en pantallas anchas (sección 9 del plan). En el celular entran
 * 5 botones: el encargado y el dueño ven Métricas y "Ver menú" queda en Ajustes y en la barra lateral.
 */
export function BarraPanel({ negocio, slug, usuario, esEncargado, repara }: { negocio: string; slug: string; usuario: string; esEncargado: boolean; repara: boolean }) {
  const ruta = usePathname();
  const router = useRouter();
  const secciones = SECCIONES.filter((s) => (esEncargado || !s.soloEncargado) && (repara || !s.soloTaller)).map((s) =>
    repara && s.href === "/admin/menu" ? { ...s, nombre: "Productos", icono: Tags } : s,
  );

  async function salir() {
    // Un dispositivo compartido deja de recibir avisos de este usuario al salir.
    await desactivarAvisos();
    await llamarApi("POST", "/api/v1/admin/auth/logout", {}).catch(() => {});
    // Un pedido a medio cargar tiene datos de un cliente.
    localStorage.removeItem("panel:pedido-borrador");
    router.replace("/admin/ingresar");
    router.refresh();
  }

  return (
    <>
      <header className="cabecera-panel md:hidden">
        <span aria-hidden className="toldito hidden caramelo:block" />
        <div className="flex items-baseline gap-3 px-4 pb-1 pt-3.5">
          <p className="titulo min-w-0 flex-1 truncate !text-nowrap !leading-normal text-[1.15rem]">{negocio}</p>
          <p className="max-w-[45%] truncate text-sm text-tinta-suave">{usuario}</p>
        </div>
      </header>
      <nav
        aria-label="Panel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-superficie pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:left-0 md:right-auto md:w-60 md:border-r md:border-t-0"
      >
        <span aria-hidden className="toldito hidden max-md:!hidden caramelo:block" />
        <div className="hidden px-6 pb-6 pt-7 md:block">
          <p className="titulo text-[1.5rem]">{negocio}</p>
          <p className="mt-1.5 text-sm text-tinta-suave">{usuario}</p>
        </div>
        <ul className="flex md:flex-col md:gap-1 md:px-3">
          {secciones.map(({ href, nombre, icono: Icono, exacta }) => {
            const activa = exacta ? ruta === href : ruta.startsWith(href);
            return (
              <li key={href} className="min-w-0 flex-1 md:flex-none">
                <Link href={href} aria-current={activa ? "page" : undefined} className={`${ITEM} ${activa ? ACTIVO : INACTIVO}`}>
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors duration-200 md:size-auto md:bg-transparent ${activa ? "bg-acento text-sobre-acento" : ""}`}>
                    <Icono className="size-5" aria-hidden />
                  </span>
                  {nombre}
                </Link>
              </li>
            );
          })}
          <li className={esEncargado ? "hidden md:block" : "flex-1 md:flex-none"}>
            <a href={`/${slug}`} target="_blank" rel="noreferrer" className={`${ITEM} ${INACTIVO}`}>
              <span className="grid h-8 place-items-center md:h-auto">
                <ExternalLink className="size-5" aria-hidden />
              </span>
              {repara ? "Ver tienda" : "Ver menú"}
            </a>
          </li>
          <li className="flex-1 md:flex-none">
            <button type="button" onClick={salir} className={`${ITEM} ${INACTIVO}`}>
              <span className="grid h-8 place-items-center md:h-auto">
                <LogOut className="size-5" aria-hidden />
              </span>
              Salir
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
