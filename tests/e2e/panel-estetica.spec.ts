import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

/** El panel usa el estilo del local (MarcoPanel): se revisa en cada estilo, con los demos (`npm run db:demos`). */

const CLAVE = process.env.DEMO_PASSWORD ?? "";
test.skip(!CLAVE, "Falta DEMO_PASSWORD en .env");

test.beforeEach(async () => {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  await cliente.query("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%'").finally(() => cliente.end());
});

for (const [slug, estilo, nombre] of [
  ["demo-ada", "CARAMELO", "Supercito Ada"],
  ["demo-pizzeria", "HORNO", "Pizzería La Fugazza"],
  ["demo-resto", "MANTEL", "Restó Los Arrayanes"],
  ["demo-cafe", "BARRA", "Café Alma"],
  ["demo-rotiseria", "VEREDA", "Casa de comida Los primos"],
] as const) {
  test(`panel de ${slug} con el estilo ${estilo}, accesible y sin desborde`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/admin/ingresar");
    await page.getByLabel("Email").fill(`dueno@${slug}.test`);
    await page.getByLabel("Contraseña").fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL(/\/admin$/);

    // Next deja oculta la pantalla anterior (Activity): se mira solo lo visible.
    const revisar = async (pantalla: string) => {
      await expect(page.locator(`.panel[data-estilo="${estilo}"]`).filter({ visible: true })).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: scroll horizontal`).toBe(0);
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`), pantalla).toEqual([]);
    };
    for (const ruta of ["/admin", "/admin/menu", "/admin/menu/productos/nuevo", "/admin/metricas", "/admin/ajustes", "/admin/ajustes/avisos", "/admin/ajustes/usuarios"]) {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await revisar(ruta);
    }

    // Al salir, el ingreso conserva el nombre y el estilo del último local de este dispositivo.
    await page.getByRole("button", { name: "Salir" }).click();
    await page.waitForURL(/\/admin\/ingresar$/);
    await expect(page.locator("main").getByText(nombre, { exact: true }).filter({ visible: true })).toBeVisible();
    await revisar("ingreso");
  });
}
