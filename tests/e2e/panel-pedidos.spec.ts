import { expect, test, type Page } from "@playwright/test";
import "dotenv/config";
import { Client } from "pg";

/** Pantalla de Pedidos: confirmar desde el detalle, pago y dirección a la vista, columnas y sonido que insiste. */
const CLAVE = process.env.SEED_PASSWORD ?? "";
const ESQUINA = "(SELECT id FROM business WHERE slug = 'la-esquina')";
const NOMBRE = "E2E Panel";
test.skip(!CLAVE, "Falta SEED_PASSWORD en .env");

async function sql<T extends Record<string, unknown>>(texto: string, valores: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    return (await c.query(texto, valores)).rows as T[];
  } finally {
    await c.end();
  }
}

/** Cuenta los osciladores que arrancan: es lo único del sonido que se puede mirar en la prueba. */
function contarNotas() {
  const w = window as unknown as { notas: number };
  w.notas = 0;
  const original = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (cuando?: number) {
    w.notas++;
    return original.call(this, cuando);
  };
}
const notas = (page: Page) => page.evaluate(() => (window as unknown as { notas: number }).notas);

async function ingresar(page: Page) {
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%'");
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill("staff@la-esquina.test");
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin$/);
}

/** Un delivery cargado por el local, que se devuelve a "pendiente" como si viniera del menú. */
async function pedidoPendiente(page: Page) {
  const [producto] = await sql<{ id: string; price_cents: number }>(
    `SELECT id, price_cents FROM product p WHERE business_id = ${ESQUINA} AND is_active AND NOT is_sold_out AND archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM product_option_group g WHERE g.product_id = p.id) LIMIT 1`,
  );
  const cuerpo = {
    clientRequestId: crypto.randomUUID(),
    source: "PHONE",
    fulfillment: "DELIVERY",
    items: [{ productId: producto.id, quantity: 1 }],
    customer: { name: NOMBRE, phone: null },
    address: { street: "Manzana 5, casa 12", neighborhood: "Centro", reference: null },
    payment: { method: "CASH" },
    note: null,
  };
  const r = await page.request.post("/api/v1/admin/orders", { headers: { "content-type": "application/json", origin: "http://localhost:3000" }, data: cuerpo });
  expect(r.ok(), await r.text()).toBe(true);
  await sql(`UPDATE customer_order SET status = 'PENDING', confirmed_at = NULL, estimated_minutes = NULL, updated_at = now() WHERE business_id = ${ESQUINA} AND customer_name = $1`, [NOMBRE]);
}

test("el pedido muestra dirección y pago, insiste con el sonido y se confirma desde el detalle", async ({ page }) => {
  await page.addInitScript(contarNotas);
  await page.setViewportSize({ width: 1440, height: 900 });
  await ingresar(page);
  await pedidoPendiente(page);
  await page.reload();

  const tarjeta = page.getByRole("article").filter({ hasText: NOMBRE });
  await expect(tarjeta).toContainText("Manzana 5, casa 12");
  await expect(tarjeta).toContainText("Efectivo");
  // En la compu, las columnas vacías conservan su lugar.
  for (const titulo of ["Nuevos", "Confirmados", "En preparación", "Listos"]) await expect(page.getByRole("heading", { name: new RegExp(titulo) }).first()).toBeVisible();

  // Un toque cualquiera activa el sonido, y vuelve a sonar solo mientras nadie lo confirme.
  await page.getByRole("heading", { level: 1, name: "Pedidos" }).click();
  await expect(page.getByRole("link", { name: /Sonido activado/ })).toBeVisible();
  await expect.poll(() => notas(page), { timeout: 15_000 }).toBeGreaterThan(0);

  await tarjeta.getByText(NOMBRE).click();
  const detalle = page.getByRole("dialog");
  await detalle.getByRole("button", { name: "45′" }).click();
  await expect(detalle.getByText("Confirmado", { exact: true })).toBeVisible();
  expect(await sql(`SELECT status, estimated_minutes FROM customer_order WHERE business_id = ${ESQUINA} AND customer_name = $1 ORDER BY created_at DESC LIMIT 1`, [NOMBRE])).toEqual([{ status: "CONFIRMED", estimated_minutes: 45 }]);
});

test("el sonido se elige en Ajustes, se puede escuchar y queda guardado", async ({ page }) => {
  await page.addInitScript(contarNotas);
  await ingresar(page);
  await page.goto("/admin/ajustes/avisos");
  await page.getByRole("button", { name: "Escuchar Alarma" }).click();
  await expect.poll(() => notas(page)).toBeGreaterThan(0);
  await page.getByRole("radio", { name: /Timbre/ }).check();
  await page.getByRole("checkbox", { name: /Repetir/ }).uncheck();
  await page.reload();
  await expect(page.getByRole("radio", { name: /Timbre/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Repetir/ })).not.toBeChecked();
});

test("en el celular, Salir está en Ajustes y no en la barra", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page);
  await expect(page.getByRole("button", { name: "Salir" })).toHaveCount(0);
  await page.goto("/admin/ajustes");
  await page.getByRole("button", { name: "Salir" }).click();
  await page.waitForURL(/\/admin\/ingresar$/);
});

async function borrar() {
  const mios = "SELECT id FROM customer_order WHERE customer_name = $1";
  await sql(`DELETE FROM order_item_option WHERE order_item_id IN (SELECT id FROM order_item WHERE order_id IN (${mios}))`, [NOMBRE]);
  await sql(`DELETE FROM order_item WHERE order_id IN (${mios})`, [NOMBRE]);
  await sql(`DELETE FROM order_status_history WHERE order_id IN (${mios})`, [NOMBRE]);
  await sql(`DELETE FROM audit_log WHERE entity_id IN (SELECT id::text FROM (${mios}) p)`, [NOMBRE]);
  await sql("DELETE FROM customer_order WHERE customer_name = $1", [NOMBRE]);
}
test.beforeAll(borrar);
test.afterAll(borrar);
