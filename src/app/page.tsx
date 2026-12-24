import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Dueno } from "@/componentes/landing/dueno";
import { fuentesLanding } from "@/componentes/landing/fuentes";
import "@/componentes/landing/landing.css";
import { Precio } from "@/componentes/landing/precio";
import { Preguntas } from "@/componentes/landing/preguntas";
import { Viaje } from "@/componentes/landing/viaje";

export const metadata: Metadata = {
  title: { absolute: "Ecovex Pedidos · Menú online y pedidos para tu negocio" },
  description: "Tu cliente elige desde el celular y el pedido te llega listo para preparar. $ 30.000 por mes, con el primer mes gratis.",
};

export const viewport: Viewport = { themeColor: "#0e2b24" };

function Logo() {
  return (
    <span className="lp-logo">
      <span aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      ecovex <small>pedidos</small>
    </span>
  );
}

export default function Home() {
  return (
    <div className={`lp ${fuentesLanding}`}>
      <header className="lp-cabecera">
        <div>
          <a href="#inicio" aria-label="Ecovex Pedidos, ir al inicio">
            <Logo />
          </a>
          <nav aria-label="Principal">
            <a href="#demos">Demos</a>
            <a href="#precio">Precio</a>
            <Link href="/admin/ingresar">Ingresar</Link>
          </nav>
        </div>
      </header>
      <main>
        <Viaje />
        <Dueno />
        <Precio />
        <Preguntas />
      </main>
      <footer className="lp-pie-pagina">
        <Logo />
        <p>
          ¿Tu negocio trabaja con turnos? Conocé{" "}
          <a href="https://ecovexapp.com" target="_blank" rel="noopener">
            Ecovex Turnos
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
