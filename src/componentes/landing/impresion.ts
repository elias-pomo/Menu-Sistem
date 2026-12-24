import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Imprime el abono con el scroll: el papel sube renglón por renglón, se corta y recibe el sello. */
export function montarImpresion(raiz: HTMLElement): () => void {
  gsap.registerPlugin(ScrollTrigger);
  const p = (n: string) => raiz.querySelector<HTMLElement>(`[data-p="${n}"]`)!;
  const [papel, rollo, sello, luz] = ["papel", "rollo", "sello", "luz"].map(p);
  const renglones = [...raiz.querySelectorAll<HTMLElement>('[data-p="renglon"]')];

  const ctx = gsap.context(() => {
    /** Cuánto papel falta salir cuando este renglón recién asoma entero. */
    const falta = (el: HTMLElement) => papel.offsetHeight - (el.offsetTop + el.offsetHeight) - 8;
    const t = gsap.timeline({ scrollTrigger: { trigger: rollo, start: "top 55%", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true } });

    // En la compu se marcan al imprimirse su renglón; en el celular el texto va antes que el ticket.
    const movil = window.innerWidth < 900;
    if (movil) for (const n of ["soporte", "medida"]) gsap.to(p(n), { "--barra": 1, ease: "none", scrollTrigger: { trigger: p(n), start: "top 85%", end: "top 55%", scrub: 0.4 } });

    t.fromTo(papel, { y: () => papel.offsetHeight }, { y: () => falta(renglones[0]), duration: 1.4, ease: "none" });
    renglones.slice(1).forEach((r, i) => {
      const ultimo = i === renglones.length - 2;
      // Un tirón por renglón, como la impresora de la cocina.
      t.to(papel, { y: () => (ultimo ? 0 : falta(r)), duration: ultimo ? 0.9 : 0.55, ease: "power3.out" }, "+=0.18");
      if (movil) return;
      if (r.textContent?.startsWith("Soporte")) t.to(p("soporte"), { "--barra": 1, duration: 0.5, ease: "power2.out" }, "<");
      if (r.textContent?.startsWith("Funciones")) t.to(p("medida"), { "--barra": 1, duration: 0.5, ease: "power2.out" }, "<");
    });
    t.set(luz, { backgroundColor: "#a8d5ba" });
    // El corte: el papel se suelta de la boca.
    t.to(papel, { y: -18, rotation: -1.6, duration: 0.45, ease: "back.out(2.4)" }, "+=0.15");
    t.fromTo(sello, { autoAlpha: 0, scale: 2.1, rotation: -2 }, { autoAlpha: 1, scale: 1, rotation: -5, duration: 0.4, ease: "power4.in" }, "+=0.15");
    t.to(papel, { y: -12, duration: 0.08, yoyo: true, repeat: 1 });
    t.to({}, { duration: 1.1 });
  }, raiz);

  return () => ctx.revert();
}
