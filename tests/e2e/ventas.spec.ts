import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";

/**
 * Envío por barrio, stock, cupones, ticket, cartel con QR y presupuesto del Taller, como los usan el
 * local y el cliente. Sobre la-esquina del seed y demo-celulares; al final deja todo como estaba.
 */

const CLAVE = process.env.SEED_PASSWORD ?? "";
const CLAVE_DEMO = process.env.DEMO_PASSWORD ?? "";
const CAPTURAS = process.env.CAPTURAS;
const FALLA = "Prueba e2e: presupuesto";


async function sql<T = Record<string, unknown>>(consulta: string, valores: unknown[] = []): Promise<T[]> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    return (await cliente.query(consulta, valores)).rows as T[];
  } finally {
    await cliente.end();
  }
}

const ESQUINA = "(SELECT id FROM business WHERE slug = 'la-esquina')";
const GASEOSA = `business_id = ${ESQUINA} AND name = 'Gaseosa 1,5 L'`;
let horarios: { weekday: number; opens_min: number; closes_min: number }[] = [];
let negocio: Record<string, unknown> = {};

async function limpiarVentas() {
  await sql(`DELETE FROM coupon WHERE business_id = ${ESQUINA} AND code = 'E2E10'`);
  await sql(`DELETE FROM delivery_zone WHERE business_id = ${ESQUINA}`);
  await sql(`UPDATE product SET stock = NULL WHERE ${GASEOSA}`);
}
async function limpiarTaller() {
  const mias = "SELECT id FROM repair WHERE fault = $1";
  await sql(`DELETE FROM repair_item WHERE repair_id IN (${mias})`, [FALLA]);
  await sql(`DELETE FROM repair_status_history WHERE repair_id IN (${mias})`, [FALLA]);
  await sql("DELETE FROM repair WHERE fault = $1", [FALLA]);
}

test.beforeAll(async () => {
  test.skip(!CLAVE || !CLAVE_DEMO, "Faltan SEED_PASSWORD o DEMO_PASSWORD en .env");
  [negocio] = await sql(`SELECT delivery_enabled, delivery_fee_cents, min_order_cents, accept_cash, accept_transfer FROM business WHERE id = ${ESQUINA}`);
  horarios = await sql(`SELECT weekday, opens_min, closes_min FROM opening_hour WHERE business_id = ${ESQUINA}`);
  await sql(`DELETE FROM opening_hour WHERE business_id = ${ESQUINA}`);
  for (let dia = 0; dia < 7; dia++) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${ESQUINA}, $1, 0, 1439)`, [dia]);
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%' OR key LIKE 'pedido-%' OR key LIKE 'cupon-%'");
  await limpiarVentas();
  await limpiarTaller();
});
test.afterAll(async () => {
  if (!horarios.length) return;
  await sql(`DELETE FROM opening_hour WHERE business_id = ${ESQUINA}`);
  for (const h of horarios) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${ESQUINA}, $1, $2, $3)`, [h.weekday, h.opens_min, h.closes_min]);
  await sql(`UPDATE business SET delivery_enabled = $1, delivery_fee_cents = $2, min_order_cents = $3, accept_cash = $4, accept_transfer = $5 WHERE id = ${ESQUINA}`, Object.values(negocio));
  await limpiarVentas();
  await limpiarTaller();
});

async function entrar(browser: Browser, email: string, clave: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(clave);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin\/(?!ingresar)/);
  return page;
}

/** Contraste y nombres accesibles, sin desborde a lo ancho; con CAPTURAS, guarda la pantalla. */
async function revisar(page: Page, pantalla: string) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${pantalla}.png`, fullPage: true });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.html} ${n.failureSummary}`).join(" | ")}`), pantalla).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: desborde`).toBeLessThanOrEqual(0);
}

test("el dueño carga barrios, un cupón y el stock; el cliente compra con eso y el local imprime", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const local = await entrar(browser, "owner@la-esquina.test", CLAVE);

  // Barrios con su costo.
  await local.goto("/admin/ajustes");
  const envio = local.locator("form").filter({ has: local.getByRole("heading", { name: "Envío y pagos" }) });
  await envio.getByText("Según el barrio").click();
  await envio.getByLabel("Barrio 1", { exact: true }).fill("Centro");
  await envio.getByLabel("Costo de envío a Centro").fill("0");
  await envio.getByRole("button", { name: "Agregar barrio" }).click();
  await envio.getByLabel("Barrio 2", { exact: true }).fill("Villa Luján");
  await envio.getByLabel("Costo de envío a Villa Luján").fill("2.200");
  await envio.getByRole("button", { name: "Guardar" }).click();
  await expect(envio.getByText("Guardado. El menú ya muestra los cambios.")).toBeVisible();
  await revisar(local, "ajustes-barrios");
  const ids = () => sql<{ id: string }>(`SELECT id FROM delivery_zone WHERE business_id = ${ESQUINA} ORDER BY position`);
  const antes = await ids();
  expect(antes).toHaveLength(2);
  await envio.getByRole("button", { name: "Guardar" }).click(); // guardar de nuevo no cambia los barrios
  await expect(envio.getByRole("button", { name: "Guardar" })).toBeEnabled();
  await expect.poll(ids).toEqual(antes);

  // Cupón.
  await local.getByRole("link", { name: "Cupones" }).click();
  await local.getByRole("button", { name: "Cupón" }).click();
  await local.getByLabel("Código").fill("e2e 10");
  await local.getByRole("button", { name: "Crear cupón" }).click();
  await expect(local.getByText("Ingresá el porcentaje, por ejemplo 10.")).toBeVisible();
  await local.getByLabel("Porcentaje (%)").fill("10");
  await revisar(local, "cupones-nuevo");
  await local.getByRole("button", { name: "Crear cupón" }).click();
  await expect(local.getByRole("listitem").filter({ hasText: "E2E10" })).toContainText("Activo");
  await revisar(local, "cupones");

  // Stock desde el formulario.
  await local.goto("/admin/menu");
  await local.getByRole("link", { name: "Editar Gaseosa 1,5 L" }).click();
  await local.getByText("Controlar el stock").click();
  await local.getByLabel("Unidades que quedan").fill("3");
  await revisar(local, "producto-stock");
  await local.getByRole("button", { name: "Guardar" }).click();
  await expect(local.getByText(/Para reponer:/).locator("..")).toContainText("Gaseosa 1,5 L (3)");
  await revisar(local, "menu-stock");

  // El cliente: ve lo que queda, no puede pasarse, usa el cupón y elige su barrio.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-10-21T21:00:00-03:00"));
  await page.goto("/la-esquina");
  await expect(page.getByText("Quedan 3")).toBeVisible();
  const agregar = page.getByRole("button", { name: "Agregar Gaseosa 1,5 L" });
  await agregar.click();
  await agregar.click();
  await page.getByRole("link", { name: /Ver carrito/ }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await revisar(page, "carrito");
  await page.getByRole("link", { name: /Continuar/ }).click();
  const sufijo = String(Date.now()).slice(-4);
  await page.getByText("Delivery", { exact: true }).click();
  await page.getByRole("combobox", { name: /^Barrio/ }).selectOption({ label: "Villa Luján · $ 2.200" });
  await page.getByLabel("Dirección").fill("Manzana 5, casa 12");
  await page.getByLabel("Nombre").fill(`Zoe ${sufijo}`);
  await page.getByLabel("Celular").fill(`381 559 ${sufijo}`);
  await page.getByLabel("¿Tenés un cupón?").fill("noexiste");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText("Ese cupón no existe o ya no está disponible.")).toBeVisible();
  await page.getByLabel("¿Tenés un cupón?").fill("e2e10");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText(/10 % de descuento/)).toBeVisible();
  await revisar(page, "confirmar");
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\/[A-Za-z0-9_-]{22}$/);
  const codigo = (await page.getByLabel(/^Código/).textContent())!.trim();
  await revisar(page, "seguimiento");

  const [p] = await sql<{ price_cents: number; stock: number }>(`SELECT price_cents, stock FROM product WHERE ${GASEOSA}`);
  expect(p.stock).toBe(1);
  const [o] = await sql(`SELECT total_cents, discount_cents FROM customer_order WHERE customer_name = $1`, [`Zoe ${sufijo}`]);
  expect(o).toEqual({ discount_cents: p.price_cents * 0.2, total_cents: p.price_cents * 1.8 + 220_000 });

  // El local ve qué preparar sin abrir el pedido, e imprime solo el ticket.
  await local.goto("/admin");
  const tarjeta = local.getByRole("article", { name: `Pedido ${codigo}` });
  await expect(tarjeta.getByRole("listitem")).toContainText("Gaseosa 1,5 L");
  await revisar(local, "pedidos");
  await tarjeta.getByText(`Zoe ${sufijo}`).click();
  await expect(local.getByRole("dialog").getByText("Cupón E2E10")).toBeVisible();
  await local.evaluate(() => {
    window.print = () => document.body.setAttribute("data-impreso", "si");
  });
  await local.getByRole("button", { name: "Imprimir" }).click();
  await expect(local.locator("body")).toHaveAttribute("data-impreso", "si");
  await local.emulateMedia({ media: "print" });
  const ticket = local.locator(".ticket-pedido");
  await expect(ticket).toBeVisible();
  await expect(ticket).toContainText("Villa Luján, Manzana 5, casa 12");
  await expect(local.getByRole("dialog")).toBeHidden();
  if (CAPTURAS) await local.screenshot({ path: `${CAPTURAS}/ticket.png` });
  await local.emulateMedia({ media: "screen" });
  await expect(ticket).toBeHidden();

  // Cancelar devuelve el stock.
  await local.getByRole("button", { name: "Rechazar" }).click();
  await local.getByLabel("Motivo").selectOption("OTHER");
  await local.getByRole("button", { name: "Cancelar pedido" }).click();
  await expect.poll(async () => (await sql<{ stock: number }>(`SELECT stock FROM product WHERE ${GASEOSA}`))[0].stock).toBe(3);

  // El cliente vuelve y repite el pedido.
  await page.goto("/la-esquina");
  await page.getByRole("button", { name: /Repetir tu último pedido/ }).click();
  await expect(page).toHaveURL(/\/la-esquina\/carrito$/);
  await expect(page.getByText("Gaseosa 1,5 L").first()).toBeVisible();
});

test("el cartel con QR lleva a la dirección del local", async ({ browser }) => {
  const local = await entrar(browser, "staff@la-esquina.test", CLAVE);
  await local.goto("/admin/ajustes/cartel");
  await expect(local.getByRole("img", { name: /Código QR que abre .*\/la-esquina$/ })).toBeVisible();
  await expect(local.getByRole("link", { name: "Cupones" })).toHaveCount(0); // es para el encargado
  await revisar(local, "cartel");
  await local.emulateMedia({ media: "print" });
  await expect(local.locator(".hoja-impresion .cartel-qr")).toBeVisible();
  await expect(local.getByRole("heading", { name: "Ajustes" })).toBeHidden();
});

test("el Taller manda un presupuesto y el cliente lo acepta desde el seguimiento", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo-celulares/reparar");
  await page.getByText("Samsung", { exact: true }).click();
  await page.getByLabel("Modelo").fill("Galaxy A54");
  await page.getByText("No sé qué tiene").click();
  await page.getByLabel("Falla").fill(FALLA);
  await page.getByLabel("Nombre").fill("Beto Prueba");
  await page.getByLabel("Celular", { exact: true }).last().fill("381 555 8643");
  await page.getByRole("button", { name: /Pedir reparación/ }).click();
  await page.waitForURL(/\/reparacion\/[^/]+$/);

  const local = await entrar(browser, "personal@demo-celulares.test", CLAVE_DEMO);
  await local.goto("/admin/reparaciones");
  const tarjeta = local.getByRole("article").filter({ hasText: FALLA });
  await tarjeta.getByRole("button", { name: "Recibí el equipo" }).click();
  await tarjeta.getByRole("button", { name: "Mandar presupuesto" }).click();
  await tarjeta.getByLabel("Trabajo 1", { exact: true }).fill("Pin de carga");
  await expect(tarjeta.getByLabel("Precio del trabajo 1")).not.toHaveValue(""); // lo completa con el de la lista
  await tarjeta.getByLabel("Precio del trabajo 1").fill("38.000");
  await tarjeta.getByLabel("Nota para el cliente").fill("El pin está sulfatado.");
  await revisar(local, "taller-presupuesto");
  await tarjeta.getByRole("button", { name: /Guardar presupuesto de/ }).click();
  await expect(tarjeta.getByText(/esperando respuesta/)).toBeVisible();
  await expect(tarjeta.getByRole("button", { name: "Empezar la reparación" })).toHaveCount(0);
  const mensaje = new URL((await tarjeta.getByRole("link", { name: "WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!;
  expect(mensaje).toContain("38.000");
  expect(mensaje).toContain(new URL(page.url()).pathname);
  await revisar(local, "taller-esperando");

  await page.reload();
  await expect(page.getByRole("status")).toContainText("te pasamos el presupuesto");
  await expect(page.getByText("El pin está sulfatado.")).toBeVisible();
  await revisar(page, "presupuesto-cliente");
  await page.getByRole("button", { name: "Aceptar el presupuesto" }).click();
  await expect(page.getByRole("heading", { name: "Presupuesto aceptado" })).toBeVisible();
  await revisar(page, "presupuesto-aceptado");

  await expect(tarjeta.getByText("El cliente aceptó el presupuesto.")).toBeVisible({ timeout: 15_000 });
  await tarjeta.getByRole("button", { name: "Empezar la reparación" }).click();
  await expect(tarjeta.getByRole("button", { name: "Quedó lista" })).toBeVisible();
});
