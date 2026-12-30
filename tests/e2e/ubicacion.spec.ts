import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

/**
 * Casa marcada en el mapa: el dueño marca el local en Ajustes, el cliente pone el pin al pedir un envío y
 * el panel lo muestra. Los mapas se simulan para no depender de OpenStreetMap.
 */
const CLAVE = process.env.SEED_PASSWORD ?? "";
test.skip(!CLAVE, "Falta SEED_PASSWORD en .env");

const ESQUINA = "(SELECT id FROM business WHERE slug = 'la-esquina')";
let horarios: { weekday: number; opens_min: number; closes_min: number }[] = [];

async function sql<T = unknown>(consulta: string, valores: unknown[] = []): Promise<T[]> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    return (await cliente.query(consulta, valores)).rows as T[];
  } finally {
    await cliente.end();
  }
}

test.beforeAll(async () => {
  horarios = await sql(`SELECT weekday, opens_min, closes_min FROM opening_hour WHERE business_id = ${ESQUINA}`);
  await sql(`DELETE FROM opening_hour WHERE business_id = ${ESQUINA}`);
  for (let dia = 0; dia < 7; dia++) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${ESQUINA}, $1, 0, 1439)`, [dia]);
  await sql(`UPDATE business SET latitude = NULL, longitude = NULL WHERE slug = 'la-esquina'`);
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%' OR key LIKE 'pedido-%'");
});

test.afterAll(async () => {
  await sql(`DELETE FROM opening_hour WHERE business_id = ${ESQUINA}`);
  for (const h of horarios) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${ESQUINA}, $1, $2, $3)`, [h.weekday, h.opens_min, h.closes_min]);
  await sql(`UPDATE business SET latitude = NULL, longitude = NULL WHERE slug = 'la-esquina'`);
});

const BALDOSA = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const simularMapa = (page: Page) => page.context().route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/png", body: BALDOSA }));

test("el cliente marca su casa en el mapa y el local la ve en el pedido", async ({ page, browser }) => {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));

  // El dueño marca el local.
  const local = await (await browser.newContext()).newPage();
  await simularMapa(local);
  await local.goto("/admin/ingresar");
  await local.getByLabel("Email").fill("owner@la-esquina.test");
  await local.getByLabel("Contraseña").fill(CLAVE);
  await local.getByRole("button", { name: "Ingresar" }).click();
  await local.waitForURL(/\/admin$/);
  await local.goto("/admin/ajustes");
  await local.getByRole("button", { name: "Marcar el local en el mapa" }).click();
  const mapaLocal = local.getByRole("dialog", { name: "¿Dónde está el local?" });
  await mapaLocal.getByRole("application").click({ position: { x: 200, y: 150 } });
  await mapaLocal.getByRole("button", { name: "Guardar ubicación" }).click();
  await expect(local.getByRole("button", { name: /Local marcado en el mapa/ })).toBeVisible();
  await local.locator("form", { hasText: "Datos del local" }).getByRole("button", { name: "Guardar" }).click();
  await expect(local.getByText("Guardado. El menú ya muestra los cambios.")).toBeVisible();
  const [punto] = await sql<{ latitude: number }>("SELECT latitude, longitude FROM business WHERE slug = 'la-esquina'");
  expect(punto.latitude).toBeCloseTo(-26.83, 1);

  // El cliente pide un envío y marca su casa: primero con el GPS y después tocando el mapa.
  await simularMapa(page);
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: -26.84, longitude: -65.21 });
  await page.clock.setFixedTime(new Date("2026-10-21T21:00:00-03:00"));
  await page.goto("/la-esquina");
  const gaseosa = page.getByRole("button", { name: "Agregar Gaseosa 1,5 L" });
  await gaseosa.click();
  await gaseosa.click();
  await page.goto("/la-esquina/confirmar");
  await expect(page.getByRole("button", { name: "Ubicá tu casa acá" })).toHaveCount(0); // en un retiro no hace falta
  await page.getByText("Delivery", { exact: true }).click();
  const sufijo = String(Date.now()).slice(-4);
  await page.getByLabel("Nombre").fill(`Mapa ${sufijo}`);
  await page.getByLabel("Celular").fill(`381 558 ${sufijo}`);
  const barrio = page.getByLabel("Barrio");
  if ((await barrio.evaluate((e) => e.tagName)) === "SELECT") await barrio.selectOption({ index: 1 });
  else await barrio.fill("Centro");
  await page.getByLabel("Dirección").fill("Manzana 5, casa 12");

  await page.getByRole("button", { name: "Ubicá tu casa acá" }).click();
  const mapa = page.getByRole("dialog", { name: "Ubicá tu casa" });
  await expect(mapa.getByRole("button", { name: "Tocá el mapa para poner el pin" })).toBeDisabled();
  await mapa.getByRole("button", { name: "Usar mi ubicación" }).click();
  await expect(mapa.getByRole("button", { name: "Guardar ubicación" })).toBeEnabled();
  await mapa.getByRole("application").click({ position: { x: 120, y: 120 } });
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  await mapa.getByRole("button", { name: "Guardar ubicación" }).click();
  await expect(page.getByRole("button", { name: "Casa marcada" })).toBeVisible();

  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/la-esquina\/pedido\//);
  const codigo = (await page.getByLabel(/^Código/).textContent())!.trim();

  // El local ve el pin y lo puede mandar al delivery.
  await local.goto("/admin");
  await local.getByRole("article", { name: `Pedido ${codigo}` }).getByText(`Mapa ${sufijo}`).click();
  const detalle = local.getByRole("dialog");
  const enlace = (await detalle.getByRole("link", { name: "Ver en el mapa" }).getAttribute("href"))!;
  expect(enlace).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=-26\.8\d+,-65\.2\d+$/);
  const envio = new URL((await detalle.getByRole("link", { name: "Mandar al delivery" }).getAttribute("href"))!);
  expect(envio.searchParams.get("text")).toContain(enlace);

  // La próxima vez queda recordada, salvo que cambie la dirección.
  await page.goto("/la-esquina");
  await gaseosa.click();
  await page.goto("/la-esquina/confirmar");
  await page.getByText("Delivery", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Casa marcada" })).toBeVisible();
  await page.getByLabel("Dirección").fill("Manzana 9, casa 1");
  await expect(page.getByRole("button", { name: "Ubicá tu casa acá" })).toBeVisible();
  expect(errores).toEqual([]);
});
