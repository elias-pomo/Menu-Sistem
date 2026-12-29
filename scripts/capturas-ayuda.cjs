/**
 * Saca las capturas del manual (`/ayuda`) de las demos de la base LOCAL. Uso, con `npm run start` andando:
 *   npm run db:demos -- --reset && node scripts/capturas-ayuda.cjs [carpeta de salida]
 * Hace un pedido en demo-cafe (los locales de muestra no cierran).
 */
/* eslint-disable @typescript-eslint/no-require-imports */
require("dotenv/config");
const { chromium } = require("@playwright/test");
const sharp = require("sharp");
const fs = require("node:fs");
const SALIDA = process.argv[2] ?? "public/ayuda";
const BASE = "http://localhost:3000";
const ANCHO = 390;

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const navegador = await chromium.launch();
  const opciones = { viewport: { width: ANCHO, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires", reducedMotion: "reduce" };
  /** Guarda la pantalla, o un recorte desde `desde` (px) de `alto` px. */
  const guardar = async (p, nombre, { desde = 0, alto = 800 } = {}) => {
    await p.waitForTimeout(700);
    const png = await p.screenshot();
    await sharp(png).extract({ left: 0, top: Math.round(desde) * 2, width: ANCHO * 2, height: Math.min(1600 - Math.round(desde) * 2, Math.round(alto) * 2) }).resize({ width: 640 }).webp({ quality: 80 }).toFile(`${SALIDA}/${nombre}.webp`);
    console.log("ok", nombre);
  };
  /** Lleva un elemento arriba de la pantalla, con un poco de aire. */
  const subir = (l, aire = 84) => l.evaluate((e, a) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - a, behavior: "instant" }), aire);
  const paso = async (nombre, f) => {
    try {
      await f();
    } catch (e) {
      console.error("FALLÓ", nombre, e.message.split("\n").slice(0, 3).join(" "));
    }
  };

  // ─── Cliente ───
  let codigo = "";
  const cc = await navegador.newContext(opciones);
  const c = await cc.newPage();
  c.setDefaultTimeout(8000);
  await paso("cliente", async () => {
    await c.goto(`${BASE}/demo-cafe`);
    await guardar(c, "cliente-menu");
    await c.getByRole("button", { name: /Desayuno Alma/ }).first().click();
    const hoja = c.getByRole("dialog");
    await hoja.waitFor();
    for (const g of await hoja.locator("fieldset").all()) if (await g.locator('input[type="radio"]').count()) await g.locator("label").first().click();
    await guardar(c, "cliente-producto");
    await hoja.getByRole("button", { name: /Sumar|Más|Agregar uno/ }).first().click(); // dos, para pasar el mínimo
    await hoja.getByRole("button", { name: /Agregar/ }).click();
    await hoja.waitFor({ state: "hidden" });
    await c.goto(`${BASE}/demo-cafe/carrito`);
    await guardar(c, "cliente-carrito");
    await c.goto(`${BASE}/demo-cafe/confirmar`);
    await c.getByText("Retiro", { exact: true }).first().click();
    await c.getByLabel("Nombre").fill("Camila Ríos");
    await c.getByLabel("Celular").fill("381 555 0142");
    await c.getByText("Transferencia", { exact: true }).click();
    await guardar(c, "cliente-datos");
    await c.getByRole("button", { name: /Confirmar/ }).click();
    await c.waitForURL(/\/pedido\//);
    codigo = (await c.getByLabel(/^Código/).textContent()).trim();
    await guardar(c, "cliente-seguimiento");
  });
  await paso("reparar", async () => {
    await c.goto(`${BASE}/demo-celulares/reparar`);
    await guardar(c, "cliente-reparar");
  });

  // ─── Panel ───
  const entrar = async (slug) => {
    const ctx = await navegador.newContext({ ...opciones, permissions: ["notifications"] });
    // El navegador de prueba bloquea las notificaciones: se muestra el botón como la primera vez.
    await ctx.addInitScript(() => Object.defineProperty(Notification, "permission", { get: () => "default" }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(`${BASE}/admin/ingresar`);
    await p.getByLabel("Email").fill(`dueno@${slug}.test`);
    await p.getByLabel("Contraseña").fill(process.env.DEMO_PASSWORD);
    await p.getByRole("button", { name: "Ingresar" }).click();
    await p.waitForURL((u) => !u.pathname.endsWith("/ingresar"));
    return p;
  };
  const p = await entrar("demo-cafe");
  await paso("pedidos", async () => {
    await p.goto(`${BASE}/admin`);
    const nuevo = p.getByRole("article", { name: `Pedido ${codigo}` });
    await nuevo.waitFor();
    await guardar(p, "avisos", { alto: 480 });
    await p.getByRole("button", { name: "Pausar pedidos" }).click();
    await guardar(p, "pausa", { alto: 420 });
    await p.getByRole("button", { name: "Cancelar", exact: true }).first().click();
    await nuevo.getByRole("button", { name: "Confirmar" }).click();
    await subir(nuevo);
    await guardar(p, "confirmar", { desde: 64, alto: 350 });
    await nuevo.getByRole("button", { name: "30′" }).click();
    await nuevo.getByRole("button", { name: "Empezar" }).waitFor();
    await subir(nuevo);
    await guardar(p, "whatsapp", { desde: 64, alto: 350 });
    await nuevo.getByRole("button").first().click();
    await guardar(p, "detalle");
  });
  await paso("menu", async () => {
    await p.goto(`${BASE}/admin/menu`);
    await p.locator("button[aria-expanded]").first().click();
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await guardar(p, "menu", { alto: 690 });
    await p.goto(`${BASE}/admin/menu/productos/nuevo`);
    await p.getByLabel("Nombre").fill("Tostado de jamón y queso");
    await p.getByPlaceholder("9.500").fill("6.800");
    await guardar(p, "producto");
    await p.goto(`${BASE}/admin/menu/opciones`);
    await p.getByRole("button", { name: /^Editar/ }).first().click();
    await guardar(p, "opciones");
    await p.goto(`${BASE}/admin/menu/importar`);
    await guardar(p, "importar", { alto: 690 });
  });
  await paso("metricas", async () => {
    await p.goto(`${BASE}/admin/metricas`);
    await p.getByRole("button", { name: "Últimos 7 días" }).waitFor();
    await subir(p.locator("dl").first());
    await guardar(p, "metricas", { alto: 725 });
  });
  await paso("ajustes", async () => {
    await p.goto(`${BASE}/admin/ajustes`);
    await subir(p.getByRole("heading", { name: "Horarios" }), 90);
    await guardar(p, "horarios", { alto: 725 });
    await subir(p.getByRole("heading", { name: "Envío y pagos" }), 90);
    await guardar(p, "envio", { alto: 725 });
    await subir(p.getByText("Estilo del menú"), 90);
    await guardar(p, "estilos", { alto: 725 });
    await p.goto(`${BASE}/admin/ajustes/usuarios`);
    await guardar(p, "usuarios", { alto: 640 });
  });
  await paso("taller", async () => {
    const t = await entrar("demo-celulares");
    await t.goto(`${BASE}/admin/reparaciones`);
    await guardar(t, "taller");
  });
  await navegador.close();
})();
