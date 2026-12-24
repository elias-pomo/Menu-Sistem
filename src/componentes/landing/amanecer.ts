import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { alCambiarVentana, lugarEn } from "./medidas";

type Punto = readonly [number, number];

/** La sección del dueño, en una sola línea de tiempo atada al scroll, igual que el viaje del pedido. */
export function montarDueno(raiz: HTMLElement): () => void {
  gsap.registerPlugin(ScrollTrigger);
  let ctx: gsap.Context | null = null;
  const armar = () => {
    ctx?.revert();
    ctx = gsap.context(() => coreografiar(raiz), raiz);
  };
  armar();
  const dejarDeMirar = alCambiarVentana(() => {
    armar();
    ScrollTrigger.refresh();
  });
  return () => {
    dejarDeMirar();
    ctx?.revert();
  };
}

/** Las calles del reparto, en fracciones del escenario: tramos rectos y esquinas. */
const CALLES: Punto[] = [[0, 0.82], [0.12, 0.82], [0.12, 0.6], [0.3, 0.6], [0.3, 0.72], [0.52, 0.72], [0.52, 0.4], [0.7, 0.4], [0.7, 0.55], [0.86, 0.55], [0.86, 0.24], [1, 0.24]];

/** Reparte `n` puntos parejos sobre una línea quebrada, sin perder las esquinas. */
function repartir(linea: Punto[], n: number): Punto[] {
  const puntos = [...linea];
  while (puntos.length < n) {
    let [mayor, donde] = [-1, 0];
    for (let i = 1; i < puntos.length; i++) {
      const d = Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
      if (d > mayor) [mayor, donde] = [d, i];
    }
    const [a, b] = [puntos[donde - 1], puntos[donde]];
    puntos.splice(donde, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  return puntos;
}

function coreografiar(raiz: HTMLElement) {
  const escenario = raiz.querySelector<HTMLElement>(".lp-escenario-dueno")!;
  const todos = (n: string) => [...raiz.querySelectorAll<HTMLElement>(`[data-d="${n}"]`)];
  const d = (n: string) => todos(n)[0];
  const W = escenario.clientWidth;
  const H = escenario.clientHeight;
  const movil = W < 900;
  const [tablero, celular] = [d("tablero"), d("celular")];
  const cel = { w: celular.offsetWidth, h: celular.offsetHeight };

  // ─── La línea: calles → horizonte → perfil de las horas ───
  const camino = raiz.querySelector<SVGPathElement>('[data-d="linea"] path')!;
  const barras = [...d("barras").children] as HTMLElement[];
  const perfil: Punto[] = barras.flatMap((b) => {
    const { x, y, w } = lugarEn(escenario, b);
    return [[x, y], [x + w, y]] as Punto[];
  });
  const calles = repartir(CALLES.map(([x, y]) => [x * W, y * H] as Punto), perfil.length);
  const suelo = H * (movil ? 0.72 : 0.7);
  const horizonte = perfil.map((_, i): Punto => [(i / (perfil.length - 1)) * W, suelo]);
  const forma = { recta: 0, horas: 0 };
  const mezcla = (a: number, b: number, k: number) => a + (b - a) * k;
  const trazar = () =>
    camino.setAttribute(
      "d",
      perfil
        .map((p, i) => {
          const [x, y] = [0, 1].map((e) => mezcla(mezcla(calles[i][e], horizonte[i][e], forma.recta), p[e], forma.horas));
          return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(""),
    );
  trazar();

  // ─── Puntos de apoyo ───
  const alLado = movil ? { x: W / 2, y: H * 0.69 + cel.h / 2 } : { x: W - cel.w * 0.5 - W * 0.055, y: H * 0.55 };
  const solo = movil ? { x: W / 2, y: H * 0.47 + cel.h / 2 } : { x: W * 0.68, y: H * 0.52 };
  const [capturas, enlaces] = [todos("captura"), todos("demo")];
  const n = capturas.length;
  const escalaAbanico = movil ? 0.48 : Math.min(0.8, (W * 0.6) / n / cel.w);
  const abanico = (i: number) =>
    movil ? { x: W / 2 + (i - (n - 1) / 2) * W * 0.185, y: H * (0.68 + (i % 2) * 0.05) } : { x: W * 0.665 + (i - (n - 1) / 2) * cel.w * escalaAbanico * 1.06, y: H * (0.49 + (i % 2) * 0.07) };

  // ─── Punto de partida ───
  gsap.set(d("sol"), { xPercent: -50, x: W * (movil ? 0.5 : 0.68), y: suelo + 8 });
  gsap.set(d("tierra"), { top: suelo });
  gsap.set(celular, { xPercent: -50, yPercent: -50, x: alLado.x, y: H + cel.h * 0.6, transformPerspective: 1400, visibility: "visible" });
  gsap.set(todos("copia"), { xPercent: -50, yPercent: -50, x: solo.x, y: solo.y, scale: escalaAbanico, visibility: "hidden" });
  gsap.set(todos("rank"), { scaleX: 0 });
  gsap.set(barras, { scaleY: 0 });

  const t = gsap.timeline({
    defaults: { ease: "power2.inOut", duration: 0.5 },
    scrollTrigger: { trigger: raiz, start: "top top", end: "bottom bottom", scrub: 0.7 },
  });
  const entra = (i: number, en: number) => t.fromTo(d(`texto${i}`), { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power2.out" }, en);
  const sale = (i: number, en: number) => t.to(d(`texto${i}`), { autoAlpha: 0, y: -46, duration: 0.35, ease: "power2.in" }, en);
  /** Cambia un cartel por otro, en el panel y en el celular a la vez. */
  const cambiar = (de: string, a: string, en: number) => {
    t.to(todos(de), { autoAlpha: 0, duration: 0.1 }, en);
    t.fromTo(todos(a), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, immediateRender: false }, en + 0.06);
  };
  const brillar = (n: string, en: number) => t.to(todos(n), { backgroundColor: "#fdf0cf", duration: 0.12, yoyo: true, repeat: 1, repeatDelay: 0.3 }, en);

  // ─── 1: amanece ───
  t.to(forma, { recta: 1, duration: 1, onUpdate: trazar }, 0);
  t.to(d("aurora"), { opacity: 1, duration: 0.7, ease: "none" }, 0.55);
  t.to(d("sol"), { y: H * (movil ? 0.45 : 0.3), duration: 1.3, ease: "power1.out" }, 0.75);
  t.to(d("dia"), { opacity: 1, duration: 0.6, ease: "none" }, 1.35);
  t.to(d("tierra"), { yPercent: 101, duration: 0.7, ease: "power2.in" }, 1.55);
  entra(0, 1.9);

  // ─── 2: la línea son las horas ───
  t.fromTo(tablero, { y: H * 0.9, autoAlpha: 1 }, { y: 0, duration: 0.85, ease: "power3.out" }, 1.75);
  t.to(forma, { horas: 1, duration: 0.9, onUpdate: trazar }, 1.8);
  t.to(d("sol"), { opacity: 0, duration: 0.3 }, 2.2);
  t.to(barras, { scaleY: 1, duration: 0.4, stagger: 0.025, ease: "power2.out" }, 2.7);
  t.to(d("linea"), { opacity: 0, duration: 0.25 }, 3.15);
  t.to(todos("rank"), { scaleX: 1, duration: 0.4, stagger: 0.08, ease: "power2.out" }, 2.8);
  const cuenta = { k: 0 };
  const miles = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");
  const contar = () => {
    const ventas = Math.round(2262 * cuenta.k);
    d("ventas").textContent = ventas ? `$ ${miles(ventas)}.000` : "$ 0";
    d("pedidos").textContent = miles(149 * cuenta.k);
  };
  contar();
  t.to(
    cuenta,
    {
      k: 1,
      duration: 0.9,
      ease: "power2.out",
      onUpdate: contar,
    },
    2.3,
  );

  // ─── 3: el dueño toca, el cliente lo ve ───
  sale(0, 4.0);
  t.to(d("h-metricas"), { xPercent: -100, duration: 0.5 }, 4.1);
  t.fromTo(d("h-menu"), { xPercent: 100, visibility: "visible" }, { xPercent: 0, duration: 0.5 }, 4.1);
  t.to(d("tab-metricas"), { backgroundColor: "rgba(14,43,36,0)", color: "#44544f", duration: 0.2 }, 4.2);
  t.to(d("tab-menu"), { backgroundColor: "#0e2b24", color: "#eef2ef", duration: 0.2 }, 4.2);
  t.fromTo(celular, { rotationX: 16 }, { y: alLado.y, rotationX: 0, duration: 0.8, ease: "power3.out" }, 4.2);
  entra(1, 4.5);

  // En el celular el teléfono asoma por la mitad: el cliente baja hasta lo que cambia y después vuelve.
  if (movil) {
    t.to(d("rollo"), { y: -cel.h * 0.375, duration: 0.4 }, 4.75);
    t.to(d("rollo"), { y: 0, duration: 0.35 }, 6.45);
  }

  t.to(d("llave-agotado"), { "--llave": 1, color: "#b3261e", duration: 0.15 }, 5.2);
  cambiar("con-stock", "sin-stock", 5.38);
  brillar("fila-agotado", 5.36);
  t.to(d("foto-agotada"), { opacity: 0.35, duration: 0.15 }, 5.38);

  t.to(d("campo"), { boxShadow: "inset 0 0 0 2px #c8336a", duration: 0.12, yoyo: true, repeat: 1, repeatDelay: 0.35 }, 5.95);
  cambiar("precio-viejo", "precio-nuevo", 6.12);
  brillar("fila-precio", 6.2);

  const apretar = (en: number) => t.to(d("pausar"), { scale: 0.93, duration: 0.07, yoyo: true, repeat: 1 }, en);
  apretar(6.8);
  cambiar("recibiendo", "pausado", 6.9);
  apretar(7.5);
  cambiar("pausado", "recibiendo", 7.6);

  // ─── 4: el mismo celular, con la cara de cada negocio ───
  sale(1, 7.95);
  t.to(tablero, { y: H * 0.95, duration: 0.6, ease: "power2.in" }, 7.95);
  t.to(celular, { ...solo, duration: 0.75 }, 8.05);
  const fondos = todos("fondo");
  const lejos = Math.hypot(W, H);
  /** El color del negocio se abre desde el celular. */
  const abrir = (i: number, en: number) =>
    t.fromTo(fondos[i], { visibility: "visible", clipPath: `circle(0px at ${solo.x}px ${solo.y}px)` }, { clipPath: `circle(${lejos}px at ${solo.x}px ${solo.y}px)`, duration: 0.75, ease: "power2.in" }, en);
  capturas.forEach((c, i) => {
    const en = 8.35 + i * 0.95;
    t.fromTo(c, { visibility: "visible", clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)", duration: 0.5, ease: "power2.inOut" }, en);
    abrir(i, en + 0.05);
    t.to(enlaces[i], { backgroundColor: "#eef2ef", color: "#0e2b24", duration: 0.15 }, en + 0.35);
    if (i < capturas.length - 1) t.to(enlaces[i], { backgroundColor: "rgba(238,242,239,0)", color: "#eef2ef", duration: 0.15 }, en + 1.25);
  });
  entra(2, 9.2);

  // Y al final, todos juntos.
  const fin = 8.5 + n * 0.95;
  abrir(n, fin);
  t.to(enlaces[n - 1], { backgroundColor: "rgba(238,242,239,0)", color: "#eef2ef", duration: 0.15 }, fin + 0.2);
  t.set(todos("copia"), { visibility: "visible" }, fin);
  t.to(celular, { ...abanico(n - 1), scale: escalaAbanico, duration: 0.7, ease: "power3.inOut" }, fin);
  todos("copia").forEach((c, i) => t.to(c, { ...abanico(i), duration: 0.7, ease: "power3.inOut" }, fin + 0.05));
  t.to({}, { duration: 0.8 }, fin + 0.8);
}
