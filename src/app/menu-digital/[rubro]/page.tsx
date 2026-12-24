import { Plus } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QUIERO_PROBAR } from "@/componentes/landing/contacto";
import { fuentesLanding } from "@/componentes/landing/fuentes";
import "@/componentes/landing/landing.css";
import { Logo } from "@/componentes/landing/logo";
import { Ficha, fichaDePreguntas } from "@/componentes/sitio/ficha";
import { Medicion } from "@/componentes/sitio/medicion";
import { metadatosDelSitio, SITIO } from "@/componentes/sitio/metadatos";
import { Pie } from "@/componentes/sitio/pie";
import { RUBROS } from "@/componentes/sitio/rubros";

type Props = PageProps<"/menu-digital/[rubro]">;

export const viewport: Viewport = { themeColor: "#0e2b24" };
export const generateStaticParams = () => RUBROS.map(({ ruta }) => ({ rubro: ruta }));

const buscar = async (params: Props["params"]) => {
  const { rubro } = await params;
  return RUBROS.find((r) => r.ruta === rubro);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await buscar(params);
  if (!r) return { title: "Página no encontrada" };
  return metadatosDelSitio({ ruta: `/menu-digital/${r.ruta}`, titulo: r.titulo, descripcion: r.descripcion, imagen: r.ruta });
}

export default async function PaginaRubro({ params }: Props) {
  const r = await buscar(params);
  if (!r) notFound();
  const ruta = `/menu-digital/${r.ruta}`;
  return (
    <div className={`lp ${fuentesLanding}`}>
      <Medicion ruta={ruta} />
      <Ficha
        datos={[
          fichaDePreguntas(r.preguntas),
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Ecovex Pedidos", item: SITIO },
              { "@type": "ListItem", position: 2, name: r.nombre, item: SITIO + ruta },
            ],
          },
        ]}
      />
      <header className="ru-portada">
        <div className="ru-barra">
          <Link href="/" aria-label="Ecovex Pedidos, ir al inicio">
            <Logo />
          </Link>
          <Link href="/#precio">Precio</Link>
        </div>
        <div className="ru-frente">
          <div>
            <h1>{r.h1}</h1>
            <p>{r.bajada}</p>
            <div className="ru-botones">
              <a href={QUIERO_PROBAR} target="_blank" rel="noopener" className="lp-cta">
                Probarlo un mes gratis
              </a>
              <a href={`/${r.demo.slug}`} target="_blank" rel="noopener" className="lp-cta lp-cta-suave" data-demo={r.demo.slug}>
                Abrir un menú de prueba
              </a>
            </div>
          </div>
          <div className="ru-celular">
            <Image src={`/landing/demos/${r.foto}.webp`} alt={`Menú de prueba de ${r.demo.nombre} en un celular`} width={620} height={1302} preload unoptimized />
          </div>
        </div>
      </header>
      <main>
        <section className="ru-puntos">
          {r.puntos.map((p) => (
            <div key={p.titulo}>
              <h2>{p.titulo}</h2>
              <p>{p.texto}</p>
            </div>
          ))}
        </section>
        <section className="ru-precio">
          <h2>
            <span className="lp-junto">$ 30.000</span> por mes, con todo incluido
          </h2>
          <p>
            Sin comisión por pedido y con soporte por WhatsApp. El primer mes es gratis. Mirá <Link href="/#precio">todo lo que incluye</Link> o{" "}
            <Link href="/ayuda">cómo se usa el panel</Link>.
          </p>
          <a href={QUIERO_PROBAR} target="_blank" rel="noopener" className="lp-cta">
            Empezar por WhatsApp
          </a>
        </section>
        <section className="lp-preguntas">
          <div>
            <h2>Lo que suelen preguntar</h2>
          </div>
          <div>
            {r.preguntas.map(([pregunta, respuesta]) => (
              <details key={pregunta} name="preguntas">
                <summary>
                  {pregunta}
                  <Plus aria-hidden />
                </summary>
                <p>{respuesta}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Pie />
    </div>
  );
}
