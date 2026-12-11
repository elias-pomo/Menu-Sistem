import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Estilo Caramelo con el demo-ada (`npm run db:demos`): portada con fotos, apariciones y accesibilidad. */

async function accesible(page: Page, pantalla: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: scroll horizontal`).toBeLessThanOrEqual(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`), pantalla).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.clock.setFixedTime(new Date("2026-10-21T18:00:00-03:00")); // miércoles, abierto
});

test("la portada muestra las 4 primeras categorías con foto y todo se puede recorrer", async ({ page }) => {
  await page.goto("/demo-ada");
  await expect(page.getByRole("heading", { level: 1, name: "Supercito Ada" })).toBeVisible();
  await expect(page.locator(".tarjeta-foto")).toHaveCount(4);
  await expect.poll(() => page.locator(".tarjeta-foto img").evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.naturalWidth > 0).length)).toBeGreaterThanOrEqual(2);
  await accesible(page, "portada");

  const ultima = page.getByRole("button", { name: /^Perfumería \d+ productos$/ });
  await ultima.scrollIntoViewIfNeeded();
  await expect(ultima.locator("..")).toHaveCSS("opacity", "1");
  await accesible(page, "portada, abajo");

  await page.getByRole("button", { name: /^Golosinas \d+ productos$/ }).click();
  await page.getByRole("button", { name: "Agregar Alfajor triple" }).click();
  await expect(page.getByRole("link", { name: /Ver carrito/ })).toContainText("1 producto");
  await accesible(page, "categoría");

  // Las de más abajo aparecen al llegar: ninguna queda oculta en pantalla.
  await page.getByRole("button", { name: "Almacén", exact: true }).click();
  const productoFinal = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Premezcla sin TACC 1 kg" }) });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); // carga la tanda que falta
  await productoFinal.scrollIntoViewIfNeeded();
  await expect(productoFinal).toHaveCSS("opacity", "1");

  await page.goto("/demo-ada/carrito");
  await accesible(page, "carrito");
});

test("debajo de las categorías está el catálogo completo, por secciones, y se puede pedir desde ahí", async ({ page }) => {
  await page.goto("/demo-ada");
  const seccion = (name: string) => page.getByRole("region", { name });
  await seccion("Almacén").getByRole("button", { name: "Agregar Arroz largo fino 1 kg" }).click();
  await seccion("Almacén").getByRole("button", { name: "Sumar uno de Arroz largo fino 1 kg" }).click();
  await expect(page.getByRole("link", { name: /Ver carrito/ })).toContainText("2 productos");

  // Se dibuja de a tandas a medida que se baja, hasta el último producto de la última sección.
  await expect(seccion("Perfumería")).toHaveCount(0);
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByRole("heading", { level: 3, name: "Alcohol en gel 250 ml" })).toBeInViewport({ timeout: 500 });
  }).toPass();
  expect(await page.locator(".tarjeta-producto").count()).toBe(151);
  await accesible(page, "final del catálogo");
});

test("la barra y el carrito se pueden usar en un celular chico, sin desborde", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/demo-ada#almacen");
  await page.getByRole("button", { name: "Agregar Arroz largo fino 1 kg" }).first().click();
  await page.getByRole("link", { name: /Ver carrito/ }).click();
  await expect(page.getByRole("heading", { name: "Tu pedido" })).toBeVisible();
  // Con el mínimo a medias y con el mínimo completo: la canasta no ensancha la página.
  const desborde = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await desborde()).toBe(0);
  const sumar = page.getByRole("button", { name: "Sumar uno de Arroz largo fino 1 kg" });
  for (let i = 0; i < 4; i++) await sumar.click();
  await expect(page.getByText("Llegaste al mínimo")).toBeVisible();
  expect(await desborde()).toBe(0);
  await accesible(page, "carrito de Caramelo");
});

test("con movimiento reducido no se oculta nada", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo-ada");
  await page.getByRole("button", { name: /^Almacén \d+ productos$/ }).click();
  await expect(page.getByRole("heading", { name: "Aceite de girasol 1,5 L" })).toBeVisible();
  await expect(page.locator("[data-espera]")).toHaveCount(0);
});
