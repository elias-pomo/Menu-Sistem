import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Ficha, fichaDePreguntas } from "@/componentes/sitio/ficha";
import { Medicion } from "@/componentes/sitio/medicion";
import { metadatosDelSitio, SITIO } from "@/componentes/sitio/metadatos";
import { Pie } from "@/componentes/sitio/pie";
import { Dueno } from "@/componentes/landing/dueno";
import { fuentesLanding } from "@/componentes/landing/fuentes";
import "@/componentes/landing/landing.css";
import { Logo } from "@/componentes/landing/logo";
import { Precio } from "@/componentes/landing/precio";
import { Preguntas, PREGUNTAS } from "@/componentes/landing/preguntas";
import { Viaje } from "@/componentes/landing/viaje";

export const metadata: Metadata = metadatosDelSitio({
  ruta: "/",
  titulo: "Menú digital con pedidos online para tu negocio · Ecovex Pedidos",
  descripcion: "Tu cliente elige desde el celular y el pedido te llega listo para preparar. Sin comisión por pedido: $ 30.000 por mes, con el primer mes gratis.",
});

const FICHAS = [
  { "@context": "https://schema.org", "@type": "Organization", name: "Ecovex", url: "https://ecovexapp.com" },
  { "@context": "https://schema.org", "@type": "WebSite", name: "Ecovex Pedidos", url: SITIO, inLanguage: "es-AR" },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Ecovex Pedidos",
    url: SITIO,
    description: "Menú digital, pedidos online y panel para comercios.",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "30000", priceCurrency: "ARS", description: "Abono mensual, con el primer mes gratis." },
  },
  fichaDePreguntas(PREGUNTAS),
];

export const viewport: Viewport = { themeColor: "#0e2b24" };

export default function Home() {
  return (
    <div className={`lp ${fuentesLanding}`}>
      <Medicion ruta="/" />
      <Ficha datos={FICHAS} />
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
      <Pie>
        <p>Menú digital y pedidos online para negocios de barrio, hecho en Tucumán.</p>
      </Pie>
    </div>
  );
}
