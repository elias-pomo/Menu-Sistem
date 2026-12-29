import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { RUBROS } from "../../src/componentes/sitio/rubros";

/** Lo que leen Google y WhatsApp: sitemap, robots, fichas y vistas previas. Y que Analytics no llegue a los menús. */

const SITIO = "https://pedidos.ecovexapp.com";

test("robots y sitemap: las páginas del sitio, sin los locales de muestra", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${SITIO}/sitemap.xml`);
  expect(robots).toContain("Disallow: /api/");
  const r = await request.get("/sitemap.xml");
  expect(r.headers()["content-type"]).toContain("xml");
  const urls = [...(await r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const ruta of ["/ayuda", ...RUBROS.map((x) => `/menu-digital/${x.ruta}`)]) expect(urls).toContain(SITIO + ruta);
  expect(urls.filter((u) => /demo-|hawkens/.test(u))).toEqual([]);
});

test("cada página del sitio tiene título, descripción, dirección principal e imagen propios", async ({ page, request }) => {
  const vistos = new Set<string>();
  for (const ruta of ["/", "/ayuda", "/ayuda/clientes", ...RUBROS.map((r) => `/menu-digital/${r.ruta}`)]) {
    await page.goto(ruta);
    const titulo = await page.title();
    const descripcion = (await page.locator('meta[name="description"]').getAttribute("content"))!;
    expect(titulo.length, titulo).toBeLessThanOrEqual(80);
    expect(descripcion.length, descripcion).toBeLessThanOrEqual(170);
    for (const t of [titulo, descripcion]) expect(vistos.has(t), t).toBe(false);
    vistos.add(titulo).add(descripcion);
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).href).toBe(new URL(ruta, SITIO).href);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    const imagen = new URL((await page.locator('meta[property="og:image"]').first().getAttribute("content"))!);
    expect((await request.get(imagen.pathname)).headers()["content-type"]).toBe("image/jpeg");
    for (const ficha of await page.locator('script[type="application/ld+json"]').allTextContents()) JSON.parse(ficha);
  }
});

test("los menús: vista previa propia, y los de muestra fuera de los buscadores", async ({ page, request }) => {
  await page.goto("/demo-pizzeria");
  await expect(page).toHaveTitle("Pizzería La Fugazza: menú y pedidos online");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  const imagen = new URL((await page.locator('meta[property="og:image"]').first().getAttribute("content"))!);
  const r = await request.get(imagen.pathname + imagen.search);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toBe("image/png");

  // Bauty comparte su propia imagen; WhatsApp descarta las pesadas.
  await page.goto("/bauty-burger");
  const propia = new URL((await page.locator('meta[property="og:image"]').first().getAttribute("content"))!);
  const b = await request.get(propia.pathname + propia.search);
  expect(b.headers()["content-type"]).toBe("image/jpeg");
  expect((await b.body()).length).toBeLessThan(300_000);
});

test("Google Analytics solo se permite en las páginas del sitio", async ({ request }) => {
  const csp = async (ruta: string) => (await request.get(ruta)).headers()["content-security-policy"];
  for (const ruta of ["/", "/ayuda", "/ayuda/clientes", "/menu-digital/pizzerias"]) expect(await csp(ruta), ruta).toContain("googletagmanager");
  for (const ruta of ["/demo-pizzeria", "/demo-pizzeria/carrito", "/admin/ingresar", "/plataforma/ingresar"]) expect(await csp(ruta), ruta).not.toContain("google");
});

for (const width of [1366, 360]) {
  test(`páginas por rubro accesibles y sin desborde a ${width} px`, async ({ page }) => {
    const errores: string[] = [];
    page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
    await page.setViewportSize({ width, height: 780 });
    for (const r of RUBROS) {
      await page.goto(`/menu-digital/${r.ruta}`);
      await expect(page.getByRole("heading", { level: 1, name: r.h1 })).toBeVisible();
      await expect(page.getByRole("link", { name: "Abrir un menú de prueba" })).toHaveAttribute("href", `/${r.demo.slug}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r.ruta).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`), r.ruta).toEqual([]);
    }
    expect(errores).toEqual([]);
  });
}
