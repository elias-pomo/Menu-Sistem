import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

/** Servicio técnico con el estilo Banco: pedir una reparación, verla en el Taller y seguirla. Sobre demo-celulares. */

const CLAVE = process.env.DEMO_PASSWORD ?? "";
const CAPTURAS = process.env.CAPTURAS;
const FALLA = "Prueba e2e: no carga";

async function sql(consulta: string, valores: unknown[] = []) {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    return (await cliente.query(consulta, valores)).rows;
  } finally {
    await cliente.end();
  }
}

async function borrarPrueba() {
  const mias = "SELECT id FROM repair WHERE fault = $1";
  await sql(`DELETE FROM repair_item WHERE repair_id IN (${mias})`, [FALLA]);
  await sql(`DELETE FROM repair_status_history WHERE repair_id IN (${mias})`, [FALLA]);
  await sql("DELETE FROM repair WHERE fault = $1", [FALLA]);
}

test.beforeAll(async () => {
  const [demo] = await sql("SELECT 1 FROM business WHERE slug = 'demo-celulares' AND repairs_enabled");
  test.skip(!demo || !CLAVE, "Falta la demo: npm run db:demos");
  await borrarPrueba();
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%'");
});
test.afterAll(borrarPrueba);

async function revisar(page: Page, pantalla: string, entera = true) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${pantalla}.png`, fullPage: entera });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.html} ${n.failureSummary}`).join(" | ")}`), pantalla).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: desborde`).toBeLessThanOrEqual(0);
}

test("pedir una reparación, recibirla en el Taller y ver el avance", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const csp: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text()) && !/eval/i.test(m.text())) csp.push(m.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo-celulares");
  await expect(page.getByRole("heading", { level: 1, name: "Punto Celu" })).toBeVisible();
  await revisar(page, "1-portada", false);
  await page.getByRole("link", { name: "Pedir una reparación" }).click();

  // Vacío: marca lo que falta y no manda nada.
  const enviar = page.getByRole("button", { name: /Pedir reparación/ });
  await enviar.click();
  await expect(page.getByRole("alert").filter({ hasText: "Falta completar" })).toBeVisible();
  await expect(page.getByText("Elegí la marca.")).toBeVisible();
  await expect(page.getByText("Elegí al menos un trabajo, o pedí que lo revisemos.")).toBeVisible();
  await revisar(page, "2-errores");

  await page.getByText("Samsung", { exact: true }).click();
  await page.getByLabel("Modelo").click();
  await page.keyboard.type("Galaxy A54"); // tecla por tecla: el foco no se tiene que ir a otro campo
  await expect(page.getByLabel("Modelo")).toHaveValue("Galaxy A54");
  await page.locator("#reparacion").getByText("Cambio de pantalla").click();
  await page.locator("#reparacion").getByText("Pin de carga").click();
  await expect(enviar).toContainText("130.000");
  await page.getByText("Lo buscan").click();
  await expect(enviar).toContainText("132.500");
  await page.getByLabel("Falla").fill(FALLA);
  await page.getByLabel("Barrio").fill("Centro");
  await page.getByLabel("Dirección").fill("Manzana 5, casa 12");
  await page.getByLabel("Nombre").fill("Ana Prueba");
  await page.getByLabel("Celular", { exact: true }).last().fill("381 555 8642");
  await expect(page.locator("#reparacion [aria-invalid=true]")).toHaveCount(0); // lo corregido deja de estar en rojo
  await revisar(page, "3-formulario");
  await enviar.click();

  await page.waitForURL(/\/reparacion\/[^/]+$/);
  await expect(page.getByRole("status")).toContainText("Recibimos tu solicitud");
  await expect(page.getByText("Ana Prueba")).toHaveCount(0);
  await revisar(page, "4-seguimiento");

  const panel = await (await browser.newContext({ viewport: page.viewportSize(), baseURL: new URL(page.url()).origin })).newPage();
  await panel.goto("/admin/ingresar");
  await panel.getByLabel("Email").fill("dueno@demo-celulares.test");
  await panel.getByLabel("Contraseña").fill(CLAVE);
  await panel.getByRole("button", { name: "Ingresar" }).click();
  await panel.waitForURL(/\/admin\/(?!ingresar)/);
  await panel.goto("/admin");
  await panel.getByRole("link", { name: /reparaciones nuevas? en el Taller|reparación nueva en el Taller/ }).click();
  const tarjeta = panel.getByRole("article").filter({ hasText: FALLA });
  await expect(tarjeta).toContainText("Buscarlo en Centro, Manzana 5, casa 12");
  await revisar(panel, "5-taller");
  await tarjeta.getByRole("button", { name: "Recibí el equipo" }).click();
  await expect(tarjeta.getByRole("button", { name: "Empezar la reparación" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("status")).toContainText("Ya tenemos tu equipo");

  await tarjeta.getByRole("button", { name: "Cancelar" }).click();
  await tarjeta.getByLabel("Motivo").selectOption("CUSTOMER_REQUEST");
  await tarjeta.getByRole("button", { name: "Cancelar reparación" }).click();
  await expect(tarjeta).toHaveCount(0);
  await panel.getByRole("link", { name: "Trabajos y precios" }).click();
  await expect(panel.getByRole("button", { name: "Editar Cambio de pantalla" })).toBeVisible();
  await revisar(panel, "6-trabajos");
  expect(csp).toEqual([]);
});
