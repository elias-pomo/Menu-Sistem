import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CAPAS, type EstadoEscena, type NombreCapa } from "./estado-escena";
import { crearEscena, type Escena3D, type FotosCapas } from "./hamburguesa";
import { alCambiarVentana, lugarEn } from "./medidas";

/**
 * Mueve el viaje del pedido. Una sola línea de tiempo atada al scroll: cada pieza de interfaz y la
 * hamburguesa 3D leen de ahí. Las posiciones se calculan al armarla; si cambia el ancho, se rearma.
 */

type Estado = EstadoEscena & {
  /** Avance del reparto, de 0 a 1. */
  ruta: number;
  /** Cuánto manda el mapa sobre la posición de la cajita. */
  enRuta: number;
};

/** Los tres productos del menú, para sacarles la foto. */
const MENU: readonly (readonly NombreCapa[])[] = [CAPAS, ["pan", "lechuga", "medallon", "tomate", "tapa"], ["pan", "medallon", "cheddar", "tapa"]];

const estadoInicial = (): Estado => ({
  x: 0, y: 0, radio: 60, giro: -0.5, inclina: 0.3, ladea: 0, flota: 1, sombra: 0, opacidad: 1, caja: 0, tapa: 0, ruta: 0, enRuta: 0,
  capas: CAPAS.map(() => ({ orden: 0, armada: 0 })),
});

export function montarViaje(raiz: HTMLElement, capas: FotosCapas): () => void {
  gsap.registerPlugin(ScrollTrigger);
  const escenario = raiz.querySelector<HTMLElement>(".lp-escenario")!;
  const v = (nombre: string) => raiz.querySelector<HTMLElement>(`[data-v="${nombre}"]`)!;
  const canvas = v("canvas") as unknown as HTMLCanvasElement;
  const ruta = raiz.querySelector<SVGPathElement>('[data-v="ruta"]')!;
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Sin WebGL el relato sigue: solo falta la hamburguesa.
  let escena: Escena3D | null = null;
  try {
    escena = crearEscena(canvas, capas);
    const fotos = MENU.map((elegidas) => escena!.foto(480, 400, elegidas));
    // También las usa el celular de la sección del dueño.
    document.querySelectorAll<HTMLElement>(".lp [data-foto]").forEach((el) => (el.style.backgroundImage = `url(${fotos[Number(el.dataset.foto)]})`));
  } catch (e) {
    console.warn("Sin 3D en este navegador", e);
  }

  if (quieto) {
    const estado = estadoInicial();
    const pintar = () => {
      escena?.medir();
      Object.assign(estado, { x: canvas.clientWidth / 2, y: canvas.clientHeight * 0.52, radio: 105, giro: 0.4, flota: 0, sombra: 0.6 });
      estado.capas.forEach((c) => (c.orden = c.armada = 1));
      escena?.dibujar(estado, 0);
    };
    pintar();
    window.addEventListener("resize", pintar);
    return () => {
      window.removeEventListener("resize", pintar);
      escena?.soltar();
    };
  }

  const estado = estadoInicial();
  const [plano, marca] = [v("plano"), v("marca")];
  const largo = ruta.getTotalLength();
  const punto = (t: number) => ruta.getPointAtLength(largo * t);
  const [desde, hasta] = [punto(0), punto(1)];
  let ctx: gsap.Context | null = null;
  let ultimo = "";

  const armar = () => {
    ultimo = "";
    ctx?.revert();
    Object.assign(estado, estadoInicial());
    escena?.medir();
    ctx = gsap.context(() => coreografiar(raiz, escenario, v, estado), raiz);
  };
  armar();
  gsap.to(canvas, { opacity: 1, duration: 0.9, ease: "power2.out" });

  // ─── Cuadro a cuadro ───
  let visible = true;
  const observador = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  observador.observe(escenario);
  const dibujar = (segundos: number) => {
    if (!visible) return;
    let { x, y, giro } = estado;
    if (estado.enRuta > 0) {
      const p = punto(estado.ruta);
      const q = punto(Math.min(1, estado.ruta + 0.012));
      const r = punto(Math.max(0, estado.ruta - 0.012));
      const escala = plano.clientWidth / 1680;
      // La cámara sigue al reparto en línea recta; la cajita dobla en las esquinas.
      const foco = { x: desde.x + (hasta.x - desde.x) * estado.ruta, y: desde.y + (hasta.y - desde.y) * estado.ruta };
      plano.style.transform = `rotateX(50deg) rotateZ(-16deg) translate(${(840 - foco.x) * escala}px, ${(660 - foco.y) * escala}px)`;
      plano.style.transformOrigin = "50% 50%";
      marca.style.left = `${p.x * escala}px`;
      marca.style.top = `${p.y * escala}px`;
      const caja = marca.getBoundingClientRect();
      const marco = escenario.getBoundingClientRect();
      const k = estado.enRuta;
      x += (caja.left - marco.left - x) * k;
      y += (caja.top - marco.top - estado.radio * 0.35 - y) * k;
      giro += (Math.atan2(r.x - q.x, q.y - r.y) + 0.28) * -k;
    }
    // Quieta no se vuelve a dibujar: así el paso a la sección siguiente no pelea con el 3D.
    // (Solo los números: GSAP le cuelga datos propios a cada objeto que anima.)
    const numeros = [...Object.values(estado).filter((n) => typeof n === "number"), ...estado.capas.flatMap((c) => [c.orden, c.armada])];
    const cuadro = [x, y, giro, ...numeros].join();
    if (estado.flota === 0 && cuadro === ultimo) return;
    ultimo = cuadro;
    escena?.dibujar({ ...estado, x, y, giro }, segundos);
  };
  gsap.ticker.add(dibujar);

  const dejarDeMirar = alCambiarVentana(() => {
    armar();
    ScrollTrigger.refresh();
  });

  return () => {
    dejarDeMirar();
    observador.disconnect();
    gsap.ticker.remove(dibujar);
    ctx?.revert();
    escena?.soltar();
  };
}

function coreografiar(raiz: HTMLElement, escenario: HTMLElement, v: (n: string) => HTMLElement, e: Estado) {
  const W = escenario.clientWidth;
  const H = escenario.clientHeight;
  const movil = W < 900;
  const capa = (nombre: (typeof CAPAS)[number]) => e.capas[CAPAS.indexOf(nombre)];

  const lugar = (el: HTMLElement) => lugarEn(escenario, el);

  const [celular, comanda, panel, mapa, dedo, columnas] = ["celular", "comanda", "panel", "mapa", "dedo", "columnas"].map(v);
  const cel = { w: celular.offsetWidth, h: celular.offsetHeight };
  const com = { w: comanda.offsetWidth, h: comanda.offsetHeight };

  // ─── Puntos de apoyo ───
  const portada = movil ? { x: W * 0.52, y: H * 0.77, radio: Math.min(H * 0.062, W * 0.15) } : { x: W * 0.74, y: H * 0.53, radio: Math.min(H * 0.128, W * 0.085) };
  const posCel = movil ? { x: W * 0.36, y: H * 0.41 + cel.h / 2 } : { x: W * 0.53, y: H * 0.53 };
  const columna = movil ? { x: W * 0.83, y: H * 0.7, radio: W * 0.118 } : { x: W * 0.82, y: H * 0.54, radio: Math.min(H * 0.118, W * 0.08) };
  const huecos = [0, 1, 2].map((i) => lugar(v(`hueco${i}`)));
  // En el celular se ve una columna por vez: el pedido queda quieto y corren las columnas.
  const hueco = (i: number) => (movil ? huecos[0] : huecos[i]);
  const escalaCom = Math.min(movil ? 0.82 : 1.05, huecos[0].w / com.w);
  const enHueco = (i: number) => ({ x: hueco(i).x + (movil ? (com.w * escalaCom) / 2 : hueco(i).w / 2), y: hueco(i).y + (com.h * escalaCom) / 2, scale: escalaCom });
  /** La hamburguesa va en la columna de al lado de la comanda. */
  const vecina = [1, 2, 1];
  const junto = (i: number) =>
    movil
      ? { x: W - (W - huecos[0].x - com.w * escalaCom) / 2 - 8, y: hueco(i).y + huecos[0].h * 0.48, radio: Math.min(W * 0.115, 60, huecos[0].h * 0.17) }
      : { x: huecos[vecina[i]].x + huecos[0].w / 2, y: huecos[0].y + huecos[0].h * 0.5, radio: Math.min(huecos[0].w * 0.36, huecos[0].h * 0.18) };
  const final = movil ? { x: W * 0.24, y: H * 0.72, radio: W * 0.125 } : { x: W * 0.53, y: H * 0.6, radio: Math.min(H * 0.125, W * 0.075) };
  const celFinal = movil ? { x: W * 0.73, y: H * 0.42 + (cel.h * 0.84) / 2, scale: 0.84 } : { x: W * 0.81, y: H * 0.53, scale: 1 };

  // ─── Punto de partida ───
  Object.assign(e, portada, { ladea: movil ? -0.9 : -0.3 });
  gsap.set(celular, { xPercent: -50, yPercent: -50, x: posCel.x, y: H + cel.h * 0.6, rotationY: -24, rotationX: 14, transformPerspective: 1400, visibility: "visible" });
  gsap.set(comanda, { xPercent: -50, yPercent: -50, x: posCel.x, y: posCel.y, transformPerspective: 1200, visibility: "hidden" });
  gsap.set([v("tilde0"), v("tilde1"), v("tilde2")], { scale: 0 });
  gsap.set(v("ruta"), { strokeDasharray: 1000, strokeDashoffset: 1000 });
  gsap.set(v("aviso"), { scale: 0.6, autoAlpha: 0 });

  const t = gsap.timeline({
    defaults: { ease: "power2.inOut", duration: 0.5 },
    scrollTrigger: { trigger: raiz, start: "top top", end: "bottom bottom", scrub: 0.7 },
  });

  // ─── Ayudas ───
  const entra = (i: number, en: number) => t.fromTo(v(`texto${i}`), { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power2.out" }, en);
  const sale = (i: number, en: number) => t.to(v(`texto${i}`), { autoAlpha: 0, y: -46, duration: 0.35, ease: "power2.in" }, en);
  const pantalla = (de: string, a: string, en: number) => {
    t.set(v(a), { visibility: "visible" }, en);
    t.fromTo(v(a), { xPercent: 100 }, { xPercent: 0, duration: 0.3 }, en);
    t.to(v(de), { xPercent: -30, duration: 0.3 }, en);
  };
  /** Un toque del cliente, en coordenadas de la pantalla (0 a 1). */
  const toque = (x: number, y: number, en: number) => {
    t.set(dedo, { x: cel.w * x, y: cel.h * y }, en - 0.12);
    t.fromTo(dedo, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 0.9, duration: 0.1 }, en - 0.1);
    t.to(dedo, { opacity: 0, scale: 1.7, duration: 0.14 }, en + 0.01);
  };
  const apretar = (n: string, en: number) => {
    t.to(v(n), { scale: 0.93, duration: 0.07 }, en);
    t.to(v(n), { scale: 1, duration: 0.09 }, en + 0.07);
  };
  const cambiar = (de: string, a: string, en: number) => {
    t.to(v(de), { autoAlpha: 0, duration: 0.1 }, en);
    t.fromTo(v(a), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, en + 0.06);
  };

  // ─── 1 → 2: de la portada al menú ───
  t.to(e, { giro: 0.1, duration: 0.9, ease: "none" }, 0);
  sale(0, 0.5);
  t.to(celular, { y: posCel.y, rotationY: 0, rotationX: 0, duration: 0.85, ease: "power3.out" }, 0.75);
  t.to(e, { ...columna, ladea: 0, inclina: 0.3, giro: 0.6, duration: 0.95 }, 0.65);
  entra(1, 1.15);

  // ─── 2: el cliente elige, y cada elección ordena su ingrediente ───
  toque(0.5, 0.37, 1.85);
  t.to(v("producto"), { backgroundColor: "#fdf0cf", duration: 0.1 }, 1.84);
  pantalla("p-menu", "p-producto", 1.98);
  (["pan", "tapa"] as const).forEach((c, i) => t.to(capa(c), { orden: 1, duration: 0.45 }, 1.95 + i * 0.08));
  const opcion = (i: number, en: number, capasElegidas: (typeof CAPAS)[number][]) => {
    toque(0.13, 0.54 + i * 0.0755, en);
    t.to(v(`tilde${i}`), { scale: 1, duration: 0.14, ease: "back.out(2.2)" }, en);
    capasElegidas.forEach((c, k) => t.to(capa(c), { orden: 1, duration: 0.42 }, en + k * 0.06));
  };
  opcion(0, 2.5, ["medallon", "medallon2"]);
  opcion(1, 2.85, ["cheddar", "cheddar2"]);
  opcion(2, 3.2, ["lechuga", "tomate"]);
  t.to(e, { giro: 1.5, duration: 2.2, ease: "none" }, 1.7);
  toque(0.62, 0.8, 3.6);
  apretar("b-agregar", 3.6);
  pantalla("p-producto", "p-confirmar", 3.75);
  toque(0.5, 0.93, 4.4);
  apretar("b-enviar", 4.4);

  // ─── 2 → 3: la pantalla se despega y es la comanda ───
  t.set(comanda, { visibility: "visible" }, 4.52);
  t.fromTo(comanda, { rotationX: -88, y: posCel.y + cel.h * 0.12, scale: 0.98 }, { rotationX: 0, y: posCel.y - cel.h * 0.06, scale: 1.04, duration: 0.45, ease: "power2.out" }, 4.52);
  t.to(celular, { y: H + cel.h * 0.75, rotationX: -30, scale: 0.9, duration: 0.7, ease: "power2.in" }, 4.62);
  sale(1, 4.6);
  t.set(panel, { visibility: "visible" }, 4.8);
  t.fromTo(panel, { y: H * 0.95, rotationX: 24, transformPerspective: 1600, transformOrigin: "50% 0%" }, { y: 0, rotationX: 0, duration: 0.8, ease: "power3.out" }, 4.8);
  t.to(e, { ...junto(0), giro: 2.0, flota: 0.45, duration: 0.85 }, 4.75);
  t.to(comanda, { ...enHueco(0), duration: 0.6 }, 5.05);
  entra(2, 5.25);

  // ─── 3: el local ───
  t.to(v("aviso"), { scale: 1, autoAlpha: 1, duration: 0.2, ease: "back.out(2)" }, 5.62);
  t.to(v("aviso"), { rotation: 3, duration: 0.05, yoyo: true, repeat: 5, ease: "none" }, 5.8);
  apretar("a-confirmar", 6.12);
  cambiar("a-confirmar", "a-minutos", 6.24);
  t.to(v("veinticinco"), { backgroundColor: "#191512", color: "#f5b62b", duration: 0.08 }, 6.55);
  cambiar("a-minutos", "a-listo", 6.78);
  t.to(v("aviso"), { autoAlpha: 0, scale: 0.8, duration: 0.15 }, 6.7);
  const pasar = (i: number, en: number) => {
    if (movil) t.to(columnas, { xPercent: (-100 / 3) * i, duration: 0.45 }, en);
    else t.to(comanda, { ...enHueco(i), duration: 0.5 }, en);
    t.to(e, { ...junto(i), duration: 0.5 }, en);
    t.to(comanda, { rotation: movil ? 0 : 2.5, duration: 0.25, yoyo: true, repeat: 1, ease: "sine.inOut" }, en);
  };
  pasar(1, 6.82);
  // La cocina la arma, capa por capa.
  const cocina: (typeof CAPAS)[number][] = ["pan", "lechuga", "medallon", "cheddar", "medallon2", "cheddar2", "tomate"];
  cocina.forEach((c, i) => t.to(capa(c), { armada: 1, duration: 0.3, ease: "power2.in" }, 7.2 + i * 0.13));
  t.to(e, { giro: 3.6, duration: 1.6, ease: "none" }, 6.9);
  t.to(capa("tapa"), { armada: 1, duration: 0.35, ease: "bounce.out" }, 8.2);
  t.to(e, { sombra: 0.55, duration: 0.4 }, 7.9);
  apretar("a-listo", 8.62);
  cambiar("a-listo", "a-camino", 8.76);
  pasar(2, 8.8);

  // La cajita la recibe y se cierra.
  t.to(e, { caja: 1, flota: 0, inclina: 0.46, giro: Math.PI * 2 - 0.42, duration: 0.7, ease: "power3.out" }, 9.15);
  t.to(e, { radio: junto(2).radio * (movil ? 0.72 : 0.9), duration: 0.5 }, 9.2);
  t.to(e, { tapa: 1, duration: 0.45, ease: "power2.in" }, 9.85);
  apretar("a-camino", 10.36);

  // ─── 3 → 4: la dirección se abre en el mapa ───
  const abre = { x: enHueco(2).x, y: enHueco(2).y - com.h * escalaCom * 0.14 };
  t.set(mapa, { visibility: "visible" }, 10.5);
  t.fromTo(
    mapa,
    { clipPath: `circle(0px at ${abre.x}px ${abre.y}px)` },
    { clipPath: `circle(${Math.hypot(W, H) * 1.05}px at ${abre.x}px ${abre.y}px)`, duration: 0.9, ease: "power2.in" },
    10.5,
  );
  t.to(comanda, { autoAlpha: 0, scale: escalaCom * 1.25, duration: 0.3 }, 10.75);
  sale(2, 10.5);
  t.set(panel, { visibility: "hidden" }, 11.4);
  t.to(e, { enRuta: 1, inclina: 0.85, giro: Math.PI * 2, radio: movil ? W * 0.085 : Math.min(H * 0.06, 54), sombra: 0.8, duration: 0.9 }, 10.55);
  entra(3, 11.15);

  // ─── 4: el reparto ───
  t.to(e, { ruta: 1, duration: 2.5, ease: "sine.inOut" }, 11.5);
  t.to(v("ruta"), { strokeDashoffset: 0, duration: 2.5, ease: "sine.inOut" }, 11.5);
  t.fromTo(v("globo"), { autoAlpha: 0, y: 30, scale: 0.94, transformOrigin: "100% 100%" }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.3, ease: "power2.out" }, 11.95);
  t.to(v("globo"), { autoAlpha: 0, y: -20, duration: 0.25 }, 13.5);
  t.fromTo(v("destino"), { scale: 1 }, { scale: 1.35, duration: 0.18, yoyo: true, repeat: 1 }, 13.9);

  // ─── 5: la entrega ───
  sale(3, 13.95);
  t.to(e, { ...final, enRuta: 0, inclina: 0.42, giro: Math.PI * 2 + 0.42, sombra: 0.6, duration: 0.95 }, 14.1);
  t.to(mapa, { opacity: 0.22, duration: 0.8 }, 14.1);
  for (const n of ["p-menu", "p-producto", "p-confirmar"]) t.set(v(n), { visibility: "hidden" }, 13);
  t.set(v("p-seguimiento"), { visibility: "visible" }, 13);
  t.set(celular, { x: celFinal.x, scale: celFinal.scale }, 13);
  t.fromTo(celular, { y: H + cel.h * 0.75, rotationX: 16 }, { y: celFinal.y, rotationX: 0, duration: 0.85, ease: "power3.out", immediateRender: false }, movil ? 14.6 : 14.2);
  entra(4, 14.55);
  t.fromTo(v("paso4"), { opacity: 0.3 }, { opacity: 1, duration: 0.2 }, 15.05);
  t.fromTo(v("gracias"), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.25 }, 15.15);
  t.to(e, { tapa: 0, duration: 0.7, ease: "power2.inOut" }, 15.0);
  // Un respiro para leer antes de seguir.
  t.to({}, { duration: 0.7 }, 15.7);
}
