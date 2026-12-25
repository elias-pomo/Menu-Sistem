import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Landing de Ecovex Pedidos: relato completo, sin violaciones de CSP y accesible, con y sin animaciones. */

const TITULOS = ["Tus pedidos entran solos.", "Elige sin preguntarte nada.", "Suena y ya está todo escrito.", "Sale con la dirección clara.", "Llegó, y nadie llamó para preguntar."];

const DUENO = ["Cerrás y ya sabés cómo te fue.", "Un toque tuyo, y el menú cambia.", "Cada negocio, con su propia cara."];

function vigilar(page: Page) {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`);

for (const [nombre, viewport] of [["compu", { width: 1366, height: 768 }], ["celular", { width: 390, height: 780 }]] as const) {
  test(`el viaje del pedido avanza con el scroll (${nombre})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errores = vigilar(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITULOS[0] })).toBeVisible();
    // La animación se baja aparte: está lista cuando aparece el lienzo 3D.
    await expect.poll(() => page.locator(".lp-canvas").evaluate((c) => Number(getComputedStyle(c).opacity)), { timeout: 20_000 }).toBeGreaterThan(0.99);

    const largo = await page.locator(".lp-viaje").evaluate((v) => (v as HTMLElement).offsetHeight - innerHeight);
    for (const [i, avance] of [[1, 0.18], [2, 0.42], [3, 0.77], [4, 0.99]] as const) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), largo * avance);
      await expect(page.getByRole("heading", { name: TITULOS[i] })).toBeVisible();
      await expect(page.getByRole("heading", { name: TITULOS[i - 1] })).toBeHidden();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    // La parte del dueño: una idea por vez, y al final los enlaces a las demos se pueden tocar.
    const dueno = await page.locator(".lp-dueno").evaluate((s) => ({ desde: (s as HTMLElement).offsetTop, largo: (s as HTMLElement).offsetHeight - innerHeight }));
    for (const [i, avance] of [[0, 0.24], [1, 0.42], [2, 0.98]] as const) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), dueno.desde + dueno.largo * avance);
      await expect(page.getByRole("heading", { name: DUENO[i] })).toBeVisible();
      for (const otro of DUENO.filter((_, k) => k !== i)) await expect(page.getByRole("heading", { name: otro })).toBeHidden();
    }
    for (const [rubro, slug] of [["Pizzería", "demo-pizzeria"], ["Cafetería", "demo-cafe"], ["Hamburguesería", "hawkens-food"], ["Minimarket", "demo-ada"], ["Servicio técnico", "demo-celulares"]]) {
      const enlace = page.getByRole("link", { name: rubro, exact: true });
      await expect(enlace).toHaveAttribute("href", `/${slug}`);
      await enlace.click({ trial: true });
    }

    // El precio se lee apenas se llega, y el abono termina impreso y sellado.
    await page.evaluate(() => document.querySelector("#precio")!.scrollIntoView({ behavior: "instant" }));
    await expect(page.getByRole("heading", { name: "Todo incluido por $ 30.000 al mes." })).toBeInViewport();
    await page.locator("#precio").evaluate((s) => scrollTo({ top: (s as HTMLElement).offsetTop + (s as HTMLElement).offsetHeight - innerHeight, behavior: "instant" }));
    await expect(page.getByText("Ajustes chicos a tu medida")).toBeVisible();
    await expect(page.getByText("Primer mes gratis", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Empezar por WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/549\d{10}\?text=/);

    await page.getByText("¿Cómo cobro los pedidos?").click();
    await expect(page.getByText("La plata no pasa por el sistema.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errores).toEqual([]);
  });
}

test("con animaciones reducidas se lee todo, quieto y sin problemas de accesibilidad", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/");
  for (const name of [...TITULOS, ...DUENO]) await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("Primer mes gratis", { exact: true })).toBeVisible();
  expect(await axe(page)).toEqual([]);
});
