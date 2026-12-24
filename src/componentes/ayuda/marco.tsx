import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { NECESITO_AYUDA } from "@/componentes/landing/contacto";
import { fuentesLanding } from "@/componentes/landing/fuentes";
import "@/componentes/landing/landing.css";
import { Medicion } from "@/componentes/sitio/medicion";
import { Pie } from "@/componentes/sitio/pie";
import { Logo } from "@/componentes/landing/logo";
import "./ayuda.css";
import { Indice, type Tema } from "./indice";

export type TemaGuia = Tema & { contenido: ReactNode };

/** Página del manual: cabecera, índice y un artículo por tema. */
export function Guia({ titulo, bajada, parte, temas }: { titulo: string; bajada: string; parte: "negocio" | "clientes"; temas: TemaGuia[] }) {
  return (
    <div className={`lp ay ${fuentesLanding}`}>
      <Medicion ruta={parte === "negocio" ? "/ayuda" : "/ayuda/clientes"} />
      <header className="ay-cabecera">
        <div className="ay-barra">
          <Link href="/" aria-label="Ecovex Pedidos, ir al inicio">
            <Logo />
          </Link>
          <Link href="/admin/ingresar">Ingresar</Link>
        </div>
        <h1>{titulo}</h1>
        <p>{bajada}</p>
        <nav className="ay-partes" aria-label="Partes del manual">
          <Link href="/ayuda" aria-current={parte === "negocio" ? "page" : undefined}>
            Para tu negocio
          </Link>
          <Link href="/ayuda/clientes" aria-current={parte === "clientes" ? "page" : undefined}>
            Para tus clientes
          </Link>
        </nav>
      </header>
      <div className="ay-cuerpo">
        <Indice temas={temas.map(({ id, titulo }) => ({ id, titulo }))} />
        <main>
          {temas.map((t) => (
            <section key={t.id} id={t.id} className="ay-tema">
              <h2>{t.titulo}</h2>
              {t.contenido}
            </section>
          ))}
        </main>
      </div>
      <Pie>
        <p>
          ¿No encontraste lo que buscabas?{" "}
          <a href={NECESITO_AYUDA} target="_blank" rel="noopener">
            Escribinos por WhatsApp
          </a>
          .
        </p>
      </Pie>
    </div>
  );
}

/** Texto a un lado y la pantalla real al otro. */
export function ConCaptura({ foto, alto = 800, alt, children }: { foto: string; alto?: number; alt: string; children: ReactNode }) {
  return (
    <div className="ay-doble">
      <div>{children}</div>
      <figure>
        <Image src={`/ayuda/${foto}.webp`} alt={alt} width={640} height={Math.round((alto * 640) / 390)} unoptimized />
      </figure>
    </div>
  );
}

export const Ojo = ({ children }: { children: ReactNode }) => <p className="ay-ojo">{children}</p>;
