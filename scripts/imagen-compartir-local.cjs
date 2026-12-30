/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Vista previa al compartir el link de un local con portada propia (public/marcas/{local}/compartir.jpg). No necesita el servidor.
 *   node scripts/imagen-compartir-local.cjs [bauty|hawkens]
 */
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const dato = (ruta, tipo) => `data:${tipo};base64,${fs.readFileSync(ruta).toString("base64")}`;
const LOCAL = process.argv[2] ?? "bauty";
// Los platos van en su lugar original (igual que en logo-cartel.tsx).
const { color, claro, logo, fondo, alto, platos, mezcla = "normal" } = {
  bauty: { color: "#ff5a0a", claro: "#ff8a3d", logo: "logo", mezcla: "lighten", fondo: "bandeja", alto: 777, platos: [["bandeja-sandwich", 493, 129, 613], ["bandeja-burger", 39, 28, 549]] },
  hawkens: { color: "#f5b62b", claro: "#ffd873", logo: "cartel", fondo: "plancha", alto: 756, platos: [["milanesa", 496, 207, 620], ["hamburguesa", 62, 58, 520]] },
}[LOCAL];
const foto = (n) => dato(`public/marcas/${LOCAL}/${n}.webp`, "image/webp");
const letra = dato("assets/fonts/bricolage-grotesque-800.ttf", "font/ttf");
const plato = (n, x, y, w) => `<img src="${foto(n)}" style="left:${(x / 1134) * 100}%;top:${(y / alto) * 100}%;width:${(w / 1134) * 100}%">`;

(async () => {
  const navegador = await chromium.launch();
  const p = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<html lang="es"><style>
    @font-face{font-family:B;src:url(${letra})}
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#0e0a07;font-family:B;position:relative}
    body>*{position:absolute}
    .mosaico{inset:0;background:url(${foto("mosaico")}) 0 0/300px;opacity:.16}
    .luz{inset:0;background:radial-gradient(520px 480px at 25% 40%,${color}66,transparent 70%),radial-gradient(620px 420px at 74% 58%,#ff962833,transparent 72%)}
    .escena{left:452px;top:44px;width:790px;aspect-ratio:1134/${alto}}
    .escena img{position:absolute}.escena .fondo{inset:0;width:100%;-webkit-mask:linear-gradient(90deg,transparent,#000 16%),linear-gradient(transparent 8%,#000 40%,#000 78%,transparent);-webkit-mask-composite:source-in}
    /* El logo de Bauty viene sobre negro: un disco negro atrás y mezcla "lighten" para que no se note el cuadrado. */
    .disco{left:52px;top:44px;width:424px;height:424px;border-radius:50%;background:#000;box-shadow:0 0 60px ${color}80}
    .logo{left:34px;top:26px;width:460px;mix-blend-mode:${mezcla}}
    p{left:92px;bottom:40px;width:344px;text-align:center;background:linear-gradient(160deg,${claro},${color} 55%);color:#1b1006;border-radius:99px;padding:17px 0 20px;font-size:40px;letter-spacing:-1px;box-shadow:inset 0 2px 0 #ffffff59,0 14px 40px -8px ${color}a6}
  </style><div class="mosaico"></div><div class="luz"></div>
  <div class="escena"><img class="fondo" src="${foto(fondo)}">${platos.map((p) => plato(...p)).join("")}</div>
  <div class="disco"></div><img class="logo" src="${foto(logo)}"><p>Hacé tu pedido</p>`);
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await p.screenshot({ path: `public/marcas/${LOCAL}/compartir.jpg`, type: "jpeg", quality: 86 });
  await navegador.close();
})();
