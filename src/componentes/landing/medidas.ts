/** Lugar de un elemento dentro de `marco`, sin contar transformaciones. */
export function lugarEn(marco: HTMLElement, el: HTMLElement) {
  let [x, y] = [0, 0];
  for (let n: HTMLElement | null = el; n && n !== marco; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/** Avisa cuando cambia la ventana. En el celular la barra del navegador mueve el alto a cada rato: eso no cuenta. */
export function alCambiarVentana(avisar: () => void): () => void {
  let ancho = window.innerWidth;
  let alto = window.innerHeight;
  let espera = 0;
  const revisar = () => {
    if (window.innerWidth === ancho && Math.abs(window.innerHeight - alto) <= 140) return;
    window.clearTimeout(espera);
    espera = window.setTimeout(() => {
      ancho = window.innerWidth;
      alto = window.innerHeight;
      avisar();
    }, 160);
  };
  window.addEventListener("resize", revisar);
  return () => {
    window.removeEventListener("resize", revisar);
    window.clearTimeout(espera);
  };
}
