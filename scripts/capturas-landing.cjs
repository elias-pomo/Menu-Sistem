/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Saca las capturas de los menús que muestran la landing y las páginas por rubro, de la base LOCAL. Uso, con `npm run start` andando:
 *   node scripts/capturas-landing.cjs [carpeta de salida]
 */
const { chromium } = require("@playwright/test");
const sharp = require("sharp");
const SALIDA = process.argv[2] ?? "public/landing/demos";
const LOCALES = { pizzeria: "demo-pizzeria", hawkens: "hawkens-food", cafe: "demo-cafe", ada: "demo-ada", celulares: "demo-celulares", resto: "demo-resto" };

(async () => {
  const navegador = await chromium.launch();
  await Promise.all(
    Object.entries(LOCALES).map(async ([nombre, slug]) => {
      const p = await navegador.newPage({ viewport: { width: 390, height: 819 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", timezoneId: "America/Argentina/Buenos_Aires" });
      // Un viernes a las 20: todos abiertos.
      await p.clock.install({ time: new Date("2026-12-18T20:00:00-03:00") });
      await p.goto(`http://localhost:3000/${slug}`, { waitUntil: "networkidle" });
      await p.clock.runFor(1500);
      await sharp(await p.screenshot()).resize(620, 1302, { fit: "cover", position: "top" }).webp({ quality: 82 }).toFile(`${SALIDA}/${nombre}.webp`);
      console.log("ok", nombre);
    }),
  );
  await navegador.close();
})();
