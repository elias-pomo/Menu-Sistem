"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/** Pedidos por hora de una semana, de 11 a 23. Los números del tablero salen de acá. */
export const HORAS = [2, 9, 14, 8, 3, 1, 2, 5, 12, 22, 31, 27, 13];
const MAXIMO = Math.max(...HORAS);

const RANKING = [
  ["Doble cheddar", 64],
  ["Clásica", 48],
  ["Cheddar simple", 31],
] as const;

const PRODUCTOS = [
  { nombre: "Doble cheddar", detalle: "Dos medallones y cheddar", precio: "$ 11.500" },
  { nombre: "Clásica", detalle: "Medallón, lechuga y tomate", precio: "$ 8.900", nuevo: "$ 9.500" },
  { nombre: "Cheddar simple", detalle: "Medallón y cheddar", precio: "$ 9.400", agotado: true },
];

/** Capturas reales de menús publicados. El orden es el del recorrido y el del abanico final. */
export const DEMOS = [
  { slug: "demo-pizzeria", rubro: "Pizzería", foto: "/landing/demos/pizzeria.webp" },
  { slug: "demo-cafe", rubro: "Cafetería", foto: "/landing/demos/cafe.webp" },
  { slug: "hawkens-food", rubro: "Hamburguesería", foto: "/landing/demos/hawkens.webp" },
  { slug: "demo-ada", rubro: "Minimarket", foto: "/landing/demos/ada.webp" },
  { slug: "demo-celulares", rubro: "Servicio técnico", foto: "/landing/demos/celulares.webp" },
];

function Tablero() {
  return (
    <div className="lp-tablero" data-d="tablero" aria-hidden>
      <div className="lp-panel-barra">
        <b>Brasa Norte</b>
        <span className="lp-pestanas">
          <span data-d="tab-metricas">Métricas</span>
          <span data-d="tab-menu">Menú</span>
        </span>
      </div>
      <div className="lp-hojas">
        <div className="lp-hoja" data-d="h-metricas">
          <dl className="lp-cifras">
            <div>
              <dt>Ventas completadas</dt>
              <dd data-d="ventas">$ 2.262.000</dd>
            </div>
            <div>
              <dt>Pedidos recibidos</dt>
              <dd data-d="pedidos">149</dd>
            </div>
            <div>
              <dt>Ticket promedio</dt>
              <dd>$ 15.600</dd>
            </div>
          </dl>
          <div className="lp-horas">
            <p>Horas de mayor demanda</p>
            <div className="lp-barras" data-d="barras">
              {HORAS.map((n, i) => (
                <i key={i} data-hora={i + 11} style={{ height: `${(n / MAXIMO) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="lp-ranking">
            <p>Productos más pedidos</p>
            {RANKING.map(([nombre, n]) => (
              <div key={nombre}>
                {nombre} <b>{n}</b>
                <i data-d="rank" style={{ width: `${(n / RANKING[0][1]) * 100}%` }} />
              </div>
            ))}
          </div>
        </div>

        <div className="lp-hoja" data-d="h-menu">
          <div className="lp-pausa">
            <span className="lp-cambia">
              <span data-d="recibiendo">Recibiendo pedidos</span>
              <span data-d="pausado">Pedidos pausados</span>
            </span>
            <span className="lp-llave" data-d="pausar">
              <span className="lp-cambia">
                <span data-d="recibiendo">Pausar pedidos</span>
                <span data-d="pausado">Reanudar</span>
              </span>
            </span>
          </div>
          {PRODUCTOS.map((p) => (
            <div key={p.nombre} className="lp-renglon">
              <b>{p.nombre}</b>
              <span className="lp-cambia lp-precio-campo" data-d={p.nuevo && "campo"}>
                <span data-d={p.nuevo && "precio-viejo"}>{p.precio}</span>
                {p.nuevo && <span data-d="precio-nuevo">{p.nuevo}</span>}
              </span>
              <span className="lp-agotado" data-d={p.agotado && "llave-agotado"}>
                Agotado <i />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MenuVivo() {
  return (
    <div className="lp-pantalla" data-d="rollo">
      <div className="lp-local">
        <b>Brasa Norte</b>
        <span className="lp-cambia">
          <span data-d="recibiendo">Abierto hasta las 00:30</span>
          <span data-d="pausado">Pedidos pausados</span>
        </span>
      </div>
      {PRODUCTOS.map((p, i) => (
        <div key={p.nombre} className="lp-producto" data-d={p.nuevo ? "fila-precio" : p.agotado ? "fila-agotado" : undefined}>
          <span className="lp-foto" data-foto={i} data-d={p.agotado && "foto-agotada"} />
          <span>
            <b>{p.nombre}</b>
            <small>{p.detalle}</small>
            <strong className="lp-cambia">
              <span data-d={p.nuevo ? "precio-viejo" : p.agotado ? "con-stock" : undefined}>{p.precio}</span>
              {p.nuevo && <span data-d="precio-nuevo">{p.nuevo}</span>}
              {p.agotado && <span data-d="sin-stock">Agotado</span>}
            </strong>
          </span>
        </div>
      ))}
    </div>
  );
}

const Captura = ({ foto }: { foto: string }) => <Image src={foto} alt="" width={620} height={1302} sizes="270px" unoptimized />;

/**
 * El otro lado del mostrador: amanece, la ruta del reparto se vuelve el gráfico de horas y el celular del
 * cliente refleja lo que toca el dueño. Quieto, el CSS lo muestra en lista.
 */
export function Dueno() {
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vigente = true;
    let parar: (() => void) | undefined;
    import("./amanecer")
      .then(({ montarDueno }) => {
        if (vigente) parar = montarDueno(el);
      })
      .catch((e) => console.error("No se pudo cargar la animación", e));
    return () => {
      vigente = false;
      parar?.();
    };
  }, []);

  return (
    <section ref={raiz} className="lp-dueno">
      <span id="demos" className="lp-ancla" />
      <div className="lp-escenario-dueno">
        <div className="lp-cielo" aria-hidden>
          <i data-d="aurora" />
          <i data-d="dia" />
          <i data-d="sol" />
          <i data-d="tierra" />
          {DEMOS.map((d) => (
            <i key={d.slug} data-d="fondo" data-rubro={d.slug} />
          ))}
          <i data-d="fondo" />
        </div>
        <Tablero />
        <svg className="lp-linea" data-d="linea" aria-hidden>
          <path />
        </svg>
        <div className="lp-celulares" aria-hidden>
          {DEMOS.slice(0, -1).map((d) => (
            <div key={d.slug} className="lp-celular" data-d="copia">
              <div className="lp-pantallas">
                <Captura foto={d.foto} />
              </div>
            </div>
          ))}
          <div className="lp-celular" data-d="celular">
            <div className="lp-pantallas">
              <MenuVivo />
              {DEMOS.map((d) => (
                <div key={d.slug} className="lp-pantalla lp-captura" data-d="captura">
                  <Captura foto={d.foto} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="lp-textos">
          <div className="lp-texto" data-d="texto0">
            <h2>Cerrás y ya sabés cómo te fue.</h2>
            <p>A qué hora te piden más, qué sale mejor y cuánto vendiste. Sin cuadernos ni cuentas a mano.</p>
          </div>
          <div className="lp-texto" data-d="texto1">
            <h2>Un toque tuyo, y el menú cambia.</h2>
            <p>Se terminó el cheddar, subió un precio o la cocina no da más. Lo marcás en el panel y el menú queda al día.</p>
          </div>
          <div className="lp-texto lp-texto-claro" data-d="texto2">
            <h2>Cada negocio, con su propia cara.</h2>
            <p>Tu logo, tu color y un estilo pensado para tu rubro. Abrí estos menús de prueba y recorrelos como un cliente.</p>
            <ul className="lp-demos">
              {DEMOS.map((d) => (
                <li key={d.slug}>
                  <a href={`/${d.slug}`} target="_blank" rel="noopener" data-d="demo" data-demo={d.slug}>
                    {d.rubro}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
