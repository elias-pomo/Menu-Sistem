import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Manual de uso: se llega desde la landing, el índice lleva a cada tema y no hay capturas rotas. */

for (const [nombre, viewport] of [["compu", { width: 1366, height: 768 }], ["celular", { width: 390, height: 780 }]] as const) {
  for (const [ruta, titulo] of [["/ayuda", "Manual de uso"], ["/ayuda/clientes", "Cómo pedir"]] as const) {
    test(`${ruta} se lee completo y es accesible (${nombre})`, async ({ page }) => {
      const errores: string[] = [];
      page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
      page.on("pageerror", (e) => errores.push(e.message));
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize(viewport);
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();

      // Cada enlace interno tiene su destino.
      const rotos = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((a) => a.getAttribute("href")!).filter((h) => !document.getElementById(h.slice(1))));
      expect(rotos).toEqual([]);

      const capturas = page.locator("figure img");
      for (const img of await capturas.all()) {
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
        // El alto declarado es el real: nada salta al cargar.
        expect(await img.evaluate((i: HTMLImageElement) => Math.abs(i.naturalHeight - Number(i.getAttribute("height"))))).toBeLessThanOrEqual(2);
      }

      if (nombre === "celular") await page.getByText("Ir a un tema").click();
      const ultimo = page.locator(nombre === "celular" ? ".ay-indice-celular a" : ".ay-indice a").last();
      const destino = (await ultimo.getAttribute("href"))!;
      await ultimo.click();
      await expect(page.locator(destino)).toBeInViewport();
      if (nombre === "celular") await expect(ultimo).toBeHidden();

      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
      expect(errores).toEqual([]);
    });
  }
}
