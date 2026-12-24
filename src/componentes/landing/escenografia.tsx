import { Bell, Bike, Check, ChevronLeft, House, Minus, Plus, Store } from "lucide-react";

/**
 * Lo que se mueve en el viaje del pedido, recreado con la interfaz real (menú del cliente, comanda del
 * panel y seguimiento). Es decorado: el relato está en los textos, así que va con aria-hidden.
 * Los `data-v` son los nombres con los que la coreografía encuentra cada pieza.
 */

const PRODUCTOS = [
  { nombre: "Doble cheddar", detalle: "Dos medallones, cheddar, tomate y lechuga", precio: "$ 11.500" },
  { nombre: "Clásica", detalle: "Medallón, lechuga y tomate", precio: "$ 8.900" },
  { nombre: "Cheddar simple", detalle: "Medallón y cheddar", precio: "$ 9.400" },
];

export const PASOS = ["Pedido recibido", "Confirmado: 25 minutos", "En preparación", "En camino", "Entregado"];

export function Celular() {
  return (
    <div className="lp-celular" data-v="celular" aria-hidden>
      <div className="lp-pantallas">
        <div className="lp-pantalla" data-v="p-menu">
          <div className="lp-local">
            <b>Brasa Norte</b>
            <span>Abierto hasta las 00:30</span>
          </div>
          {PRODUCTOS.map((p, i) => (
            <div key={p.nombre} className="lp-producto" data-v={i === 0 ? "producto" : undefined}>
              <span className="lp-foto" data-foto={i} />
              <span>
                <b>{p.nombre}</b>
                <small>{p.detalle}</small>
                <strong>{p.precio}</strong>
              </span>
            </div>
          ))}
        </div>

        <div className="lp-pantalla" data-v="p-producto">
          <span className="lp-foto lp-foto-grande" data-foto={0} />
          <div className="lp-relleno">
            <p className="lp-titulo-chico">Doble cheddar</p>
            <p className="lp-grupo">Elegí cómo la querés</p>
            {[
              ["Doble medallón", "Incluido"],
              ["Cheddar extra", "+ $ 1.200"],
              ["Lechuga y tomate", "Incluido"],
            ].map(([n, p], i) => (
              <div key={n} className="lp-opcion">
                <span className="lp-casilla">
                  <Check data-v={`tilde${i}`} strokeWidth={4} />
                </span>
                {n}
                <em>{p}</em>
              </div>
            ))}
            <div className="lp-pie">
              <span className="lp-cantidad">
                <Minus /> 1 <Plus />
              </span>
              <span className="lp-boton" data-v="b-agregar">
                Agregar $ 12.700
              </span>
            </div>
          </div>
        </div>

        <div className="lp-pantalla" data-v="p-confirmar">
          <div className="lp-relleno">
            <p className="lp-titulo-chico lp-volver">
              <ChevronLeft /> Tu pedido
            </p>
            <div className="lp-dato">
              <small>Nombre</small>Camila Ríos
            </div>
            <div className="lp-dato">
              <small>Dirección</small>Laprida 640, Barrio Norte
            </div>
            <div className="lp-dato">
              <small>Cómo pagás</small>Efectivo al recibir
            </div>
            <dl className="lp-cuenta">
              <div>
                <dt>1 Doble cheddar</dt>
                <dd>$ 12.700</dd>
              </div>
              <div>
                <dt>Envío</dt>
                <dd>$ 1.500</dd>
              </div>
              <div className="lp-total">
                <dt>Total</dt>
                <dd>$ 14.200</dd>
              </div>
            </dl>
            <span className="lp-boton lp-boton-ancho" data-v="b-enviar">
              Confirmar pedido
            </span>
          </div>
        </div>

        <div className="lp-pantalla" data-v="p-seguimiento">
          <div className="lp-relleno">
            <p className="lp-titulo-chico">Pedido K7P2</p>
            <ol className="lp-pasos">
              {PASOS.map((p, i) => (
                <li key={p} data-v={`paso${i}`}>
                  <span>
                    <Check strokeWidth={4} />
                  </span>
                  {p}
                </li>
              ))}
            </ol>
            <p className="lp-gracias" data-v="gracias">
              ¡Que lo disfrutes!
            </p>
          </div>
        </div>
      </div>
      <span className="lp-dedo" data-v="dedo" />
    </div>
  );
}

export function Comanda() {
  return (
    <div className="lp-comanda" data-v="comanda" aria-hidden>
      <div className="lp-comanda-papel">
        <div className="lp-comanda-cabeza">
          <b>K7P2</b>
          <span>21:14</span>
        </div>
        <p className="lp-comanda-nombre">Camila Ríos</p>
        <p className="lp-comanda-dir">
          <Bike /> Laprida 640, Barrio Norte
        </p>
        <ul>
          <li>1 Doble cheddar</li>
          <li className="lp-extra">Cheddar extra</li>
        </ul>
        <p className="lp-comanda-total">
          Efectivo <b>$ 14.200</b>
        </p>
        <div className="lp-acciones">
          <span className="lp-accion" data-v="a-confirmar">
            Confirmar
          </span>
          <span className="lp-minutos" data-v="a-minutos">
            <i>15′</i>
            <i data-v="veinticinco">25′</i>
            <i>35′</i>
            <i>45′</i>
          </span>
          <span className="lp-accion" data-v="a-listo">
            Listo
          </span>
          <span className="lp-accion" data-v="a-camino">
            En camino
          </span>
        </div>
      </div>
    </div>
  );
}

const COLUMNAS = ["Nuevos", "En preparación", "Listos"];

export function Panel() {
  return (
    <div className="lp-panel" data-v="panel" aria-hidden>
      <div className="lp-panel-barra">
        <b>Brasa Norte</b>
        <span>Pedidos</span>
        <span className="lp-aviso" data-v="aviso">
          <Bell /> Pedido nuevo
        </span>
      </div>
      <div className="lp-ventana">
        <div className="lp-columnas" data-v="columnas">
          {COLUMNAS.map((c, i) => (
            <div key={c} className="lp-columna">
              <p>{c}</p>
              <div className="lp-hueco" data-v={`hueco${i}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Mapa ───────────────────────────────────────────────────────────────────

const CUADRA = 120;
const [COLS, FILAS] = [14, 11];
/** Cuadras que son plaza. */
const PLAZAS = new Set(["5-5", "10-7", "2-3"]);
const RUTA = "M 240 960 V 860 Q 240 840 260 840 H 460 Q 480 840 480 820 V 620 Q 480 600 500 600 H 940 Q 960 600 960 580 V 380 Q 960 360 980 360 H 1300 Q 1320 360 1320 340 V 262";

export function Mapa() {
  const cuadras = [];
  for (let c = 0; c < COLS; c++)
    for (let f = 0; f < FILAS; f++) {
      const plaza = PLAZAS.has(`${c}-${f}`);
      cuadras.push(<rect key={`${c}-${f}`} x={c * CUADRA + 13} y={f * CUADRA + 13} width={CUADRA - 26} height={CUADRA - 26} rx={plaza ? 30 : 9} className={plaza ? "plaza" : (c * 7 + f * 5) % 4 === 0 ? "clara" : undefined} />);
    }
  return (
    <div className="lp-mapa" data-v="mapa" aria-hidden>
      <div className="lp-plano" data-v="plano">
        <svg viewBox={`0 0 ${COLS * CUADRA} ${FILAS * CUADRA}`}>
          <g className="cuadras">{cuadras}</g>
          <g className="calles">
            <text x="560" y="725">
              Santa Fe
            </text>
            <text x="1100" y="485">
              Laprida
            </text>
            <text x="590" y="965">
              Corrientes
            </text>
          </g>
          <path d={RUTA} className="ruta-base" />
          <path d={RUTA} className="ruta" data-v="ruta" pathLength={1000} />
        </svg>
        <span className="lp-punto" style={{ left: `${(240 / 1680) * 100}%`, top: `${(960 / 1320) * 100}%` }}>
          <Store />
        </span>
        <span className="lp-punto lp-destino" data-v="destino" style={{ left: `${(1320 / 1680) * 100}%`, top: `${(240 / 1320) * 100}%` }}>
          <House />
        </span>
        <span className="lp-marca" data-v="marca" />
      </div>
    </div>
  );
}

export function Globo() {
  return (
    <div className="lp-globo" data-v="globo" aria-hidden>
      ¡Hola Camila! Tu pedido K7P2 va en camino. Son $ 14.200 en efectivo.
    </div>
  );
}
