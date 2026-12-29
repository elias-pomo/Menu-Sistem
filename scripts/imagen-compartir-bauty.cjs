/* eslint-disable @typescript-eslint/no-require-imports */
/** Vista previa de Bauty Burger al compartir su link (public/marcas/bauty/compartir.jpg). No necesita el servidor. */
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const dato = (ruta, tipo) => `data:${tipo};base64,${fs.readFileSync(ruta).toString("base64")}`;
const foto = (n) => dato(`public/marcas/bauty/${n}.webp`, "image/webp");
const letra = dato("assets/fonts/bricolage-grotesque-800.ttf", "font/ttf");
// La bandeja mide 1134 × 777; los platos van en su lugar original (igual que en logo-cartel.tsx).
const plato = (n, x, y, w) => `<img src="${foto(n)}" style="left:${(x / 1134) * 100}%;top:${(y / 777) * 100}%;width:${(w / 1134) * 100}%">`;

(async () => {
  const navegador = await chromium.launch();
  const p = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<html lang="es"><style>
    @font-face{font-family:B;src:url(${letra})}
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#0e0a07;font-family:B;position:relative}
    body>*{position:absolute}
    .mosaico{inset:0;background:url(${foto("mosaico")}) 0 0/300px;opacity:.16}
    .luz{inset:0;background:radial-gradient(520px 480px at 25% 40%,#ff5a0a66,transparent 70%),radial-gradient(620px 420px at 74% 58%,#ff962833,transparent 72%)}
    .escena{left:452px;top:44px;width:790px;aspect-ratio:1134/777}
    .escena img{position:absolute}.escena .fondo{inset:0;width:100%;-webkit-mask:linear-gradient(90deg,transparent,#000 16%),linear-gradient(transparent 8%,#000 40%,#000 78%,transparent);-webkit-mask-composite:source-in}
    /* El logo viene sobre negro: un disco negro atrás y mezcla "lighten" para que no se note el cuadrado. */
    .disco{left:52px;top:44px;width:424px;height:424px;border-radius:50%;background:#000;box-shadow:0 0 60px #ff5a0a80}
    .logo{left:34px;top:26px;width:460px;mix-blend-mode:lighten}
    p{left:92px;bottom:40px;width:344px;text-align:center;background:linear-gradient(160deg,#ff8a3d,#ff5a0a 55%);color:#1b1006;border-radius:99px;padding:17px 0 20px;font-size:40px;letter-spacing:-1px;box-shadow:inset 0 2px 0 #ffffff59,0 14px 40px -8px #ff5a0aa6}
  </style><div class="mosaico"></div><div class="luz"></div>
  <div class="escena"><img class="fondo" src="${foto("bandeja")}">${plato("bandeja-sandwich", 493, 129, 613)}${plato("bandeja-burger", 39, 28, 549)}</div>
  <div class="disco"></div><img class="logo" src="${foto("logo")}"><p>Hacé tu pedido</p>`);
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await p.screenshot({ path: "public/marcas/bauty/compartir.jpg", type: "jpeg", quality: 86 });
  await navegador.close();
})();
