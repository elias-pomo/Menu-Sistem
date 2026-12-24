/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Arma las vistas previas que se ven al compartir el sitio (public/compartir). Usa las capturas de la landing:
 * correr antes `node scripts/capturas-landing.cjs` si cambió un estilo. No necesita el servidor.
 */
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const dato = (ruta, tipo) => `data:${tipo};base64,${fs.readFileSync(ruta).toString("base64")}`;
const captura = (n) => dato(`public/landing/demos/${n}.webp`, "image/webp");
const TARJETAS = {
  portada: ["Tus pedidos entran solos.", ["pizzeria", "hawkens", "cafe"]],
  pizzerias: ["Menú digital para pizzerías", ["pizzeria"]],
  hamburgueserias: ["Menú digital para hamburgueserías", ["hawkens"]],
  cafeterias: ["Menú digital para cafeterías", ["cafe"]],
  restaurantes: ["Menú digital para restaurantes", ["resto"]],
  minimarkets: ["Catálogo online para minimarkets", ["ada"]],
  "servicio-tecnico": ["Sistema para servicio técnico", ["celulares"]],
};
const letra = dato("assets/fonts/bricolage-grotesque-800.ttf", "font/ttf");

(async () => {
  const navegador = await chromium.launch();
  await Promise.all(
    Object.entries(TARJETAS).map(async ([nombre, [titulo, fotos]]) => {
      const p = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
      await p.setContent(`<html lang="es"><style>
        @font-face{font-family:B;src:url(${letra})}
        *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#0e2b24;color:#eef2ef;font-family:B;position:relative}
        h1{position:absolute;left:64px;top:150px;width:${fotos.length > 1 ? 480 : 660}px;font-size:${fotos.length > 1 ? 78 : 80}px;line-height:.96;letter-spacing:-3px;hyphens:manual}
        .m{position:absolute;left:64px;top:56px;font-size:36px;letter-spacing:-1px}.m b{color:#a8d5ba}
        p{position:absolute;left:64px;bottom:60px;background:#c8336a;color:#fff;border-radius:99px;padding:16px 32px;font-size:28px}
        img{position:absolute;width:290px;border:9px solid #050d0a;border-radius:42px;box-shadow:0 30px 60px -20px #000a}
      </style><div class="m">ecovex <b>pedidos</b></div><h1>${titulo}</h1><p>Primer mes gratis</p>
      ${fotos.map((f, i) => `<img src="${captura(f)}" style="${fotos.length > 1 ? `left:${560 + i * 205}px;top:${[150, 60, 150][i]}px;width:260px;z-index:${i === 1 ? 2 : 1}` : "left:800px;top:62px"}">`).join("")}`);
      await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
      await p.screenshot({ path: `public/compartir/${nombre}.jpg`, type: "jpeg", quality: 86 });
    }),
  );
  await navegador.close();
})();
