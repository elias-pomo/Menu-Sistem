import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/componentes/landing/logo";
import { RUBROS } from "./rubros";
import "./sitio.css";

/** Pie de todas las páginas del sitio: enlaza cada rubro, para las personas y para los buscadores. */
export function Pie({ children }: { children?: ReactNode }) {
  return (
    <footer className="lp-pie-pagina">
      <div className="lp-pie-marca">
        <Logo />
        {children}
      </div>
      <nav aria-label="Menú digital por rubro">
        <h2>Menú digital para tu rubro</h2>
        <ul>
          {RUBROS.map((r) => (
            <li key={r.ruta}>
              <Link href={`/menu-digital/${r.ruta}`}>{r.nombre}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label="Más de Ecovex">
        <h2>Ecovex</h2>
        <ul>
          <li>
            <Link href="/ayuda">Manual de uso</Link>
          </li>
          <li>
            <Link href="/admin/ingresar">Ingresar al panel</Link>
          </li>
          <li>
            <a href="https://ecovexapp.com" target="_blank" rel="noopener">
              Ecovex Turnos
            </a>
          </li>
        </ul>
      </nav>
      {process.env.NEXT_PUBLIC_GA_ID && <p className="lp-pie-nota">Usamos cookies de Google Analytics para contar las visitas a estas páginas. En los menús y en el panel no.</p>}
    </footer>
  );
}
