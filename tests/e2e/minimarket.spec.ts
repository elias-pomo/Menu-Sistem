import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { Client } from "pg";

/**
 * Minimarket: catálogo con buscador, venta por peso, pedido por WhatsApp al local e importación desde
 * Excel. Usa el demo-market (`npm run db:demos`) y, para importar, la-esquina del seed.
 */

const DEMO = process.env.DEMO_PASSWORD ?? "";
const SEED = process.env.SEED_PASSWORD ?? "";
test.skip(!DEMO || !SEED, "Faltan DEMO_PASSWORD o SEED_PASSWORD en .env");
test.describe.configure({ mode: "serial" });

const MARKET = "(SELECT id FROM business WHERE slug = 'demo-market')";
const CATEGORIA = "Importada e2e";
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

async function limpiar() {
  await sql("DELETE FROM product WHERE category_id IN (SELECT id FROM category WHERE name = $1)", [CATEGORIA]);
  await sql("DELETE FROM category WHERE name = $1", [CATEGORIA]);
  await sql("DELETE FROM audit_log WHERE action = 'menu.imported'");
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%' OR key LIKE 'pedido-%'");
}

// El servidor valida el horario con la hora real: durante la prueba el market abre todo el día.
test.beforeAll(async () => {
  await limpiar();
  horarios = await sql(`SELECT weekday, opens_min, closes_min FROM opening_hour WHERE business_id = ${MARKET}`);
  expect(horarios.length, "falta cargar los demos: npm run db:demos").toBeGreaterThan(0);
  await sql(`DELETE FROM opening_hour WHERE business_id = ${MARKET}`);
  for (let dia = 0; dia < 7; dia++) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${MARKET}, $1, 0, 1439)`, [dia]);
});

test.afterAll(async () => {
  await sql(`DELETE FROM opening_hour WHERE business_id = ${MARKET}`);
  for (const h of horarios) await sql(`INSERT INTO opening_hour (business_id, weekday, opens_min, closes_min) VALUES (${MARKET}, $1, $2, $3)`, [h.weekday, h.opens_min, h.closes_min]);
  await limpiar();
});

async function accesible(page: Page, pantalla: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: scroll horizontal`).toBeLessThanOrEqual(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`), pantalla).toEqual([]);
}

test("el cliente busca, arma el carrito con peso y manda el pedido por WhatsApp", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.clock.setFixedTime(new Date("2026-10-21T18:00:00-03:00")); // miércoles, abierto con cualquier horario
  await page.goto("/demo-market");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Arranca en las góndolas, sin dibujar los 150 productos.
  const gondola = page.getByRole("button", { name: /^Fiambrería .*\d+ productos$/ });
  await expect(gondola).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(0);
  await accesible(page, "góndolas");

  // Buscar sin acentos y sumar desde la tarjeta.
  const buscador = page.getByRole("searchbox", { name: "Buscar productos" });
  await buscador.fill("lavandina");
  await page.getByRole("button", { name: "Agregar Lavandina 1 L" }).click();
  await page.getByRole("button", { name: "Sumar uno de Lavandina 1 L" }).click();
  await page.getByRole("button", { name: "Sumar uno de Lavandina 1 L" }).click();
  await page.getByRole("button", { name: "Restar uno de Lavandina 1 L" }).click();
  await accesible(page, "búsqueda");
  await buscador.fill("xyzw");
  await expect(page.getByText("No encontramos “xyzw”")).toBeVisible();
  await page.getByRole("button", { name: "Ver categorías" }).click();

  // Fiambre por peso: arranca en ¼ kg y se ajusta de a 50 g.
  await gondola.click();
  await page.getByRole("button", { name: "Agregar Jamón cocido" }).click();
  const hoja = page.getByRole("dialog", { name: "Jamón cocido" });
  await expect(hoja.getByRole("radio", { name: "¼ kg" })).toBeChecked();
  await hoja.getByRole("button", { name: "Sumar 50 gramos" }).click();
  await hoja.getByLabel(/Aclaraciones/).fill("Cortado fino");
  await expect(hoja.getByRole("button", { name: /^Agregar/ })).toHaveText(/\$\s4\.440/); // 300 g a $ 14.800 el kilo
  await accesible(page, "hoja por peso");
  await hoja.getByRole("button", { name: /^Agregar/ }).click();
  await expect(hoja).toBeHidden();
  await expect(page.getByText("300 g en el carrito")).toBeVisible();

  // "Atrás" vuelve a las góndolas, no sale del local.
  await page.goBack();
  await expect(gondola).toBeVisible();

  await buscador.fill("cola 2,25");
  await page.getByRole("button", { name: "Agregar Gaseosa cola 2,25 L" }).click();
  const barra = page.getByRole("link", { name: /Ver carrito/ });
  await expect(barra).toContainText("4 productos"); // 2 lavandinas + 1 fiambre + 1 gaseosa
  await barra.click();
  await expect(page.getByText("Lo que va por peso puede variar")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: /Continuar/ }).click();

  const sufijo = String(Date.now()).slice(-4);
  await page.getByText("Delivery", { exact: true }).click();
  // Sin dirección no se confirma, y lo dice en cada campo. La guardada con el formato anterior se junta en un campo.
  await expect(page.getByLabel(/Altura|Calle|Piso/)).toHaveCount(0);
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByText("Ingresá el barrio.")).toBeVisible();
  await expect(page.getByText("Ingresá la dirección.")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("cliente", JSON.stringify({ street: "Mendoza", number: "1200", unit: "2B", neighborhood: "Centro" })));
  await page.reload();
  await page.getByText("Delivery", { exact: true }).click();
  await expect(page.getByLabel("Dirección")).toHaveValue("Mendoza 1200, 2B");
  await page.getByLabel("Nombre").fill("Ana Market");
  await page.getByLabel("Celular").fill(`381 558 ${sufijo}`);
  await page.getByLabel("Dirección").fill("Manzana 5, casa 12");
  await page.getByLabel("Barrio").fill("Centro");
  await page.getByLabel(/¿Con cuánto pagás\?/).fill("20.000");
  await expect(page.getByText("Se abre WhatsApp con tu pedido escrito")).toBeVisible();
  await page.context().route("https://wa.me/**", (r) => r.fulfill({ status: 200, body: "ok" }));

  // Al confirmar, WhatsApp se abre solo con el mismo mensaje que queda en el botón.
  const [sola] = await Promise.all([page.context().waitForEvent("page"), page.getByRole("button", { name: /Confirmar pedido/ }).click()]);
  await expect(page).toHaveURL(/\/demo-market\/pedido\/[A-Za-z0-9_-]{22}$/);
  await sola.waitForURL(/^https:\/\/wa\.me\//);
  const enlace = page.getByRole("link", { name: "Abrir WhatsApp de nuevo" });
  const destino = new URL((await enlace.getAttribute("href"))!);
  expect(sola.url()).toBe(destino.href);
  await sola.close();
  expect(destino.origin + destino.pathname).toBe("https://wa.me/5493815550104");
  const texto = destino.searchParams.get("text")!.replace(/ /g, " ");
  expect(texto).toContain("• 2× Lavandina 1 L: $ 3.000");
  expect(texto).toContain("• 300 g Jamón cocido: $ 4.440\n   Cortado fino");
  expect(texto).toContain("*Total: $ 12.340*");
  expect(texto).toContain("*Entrega:* Centro, Manzana 5, casa 12");
  expect(texto).toContain("*Pago:* Efectivo, paga con $ 20.000");
  await accesible(page, "seguimiento con WhatsApp");

  // Al recargar no se abre otra vez: queda el botón.
  await page.reload();
  const boton = page.getByRole("link", { name: "Enviar pedido por WhatsApp" });
  await expect(boton).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  const [pestana] = await Promise.all([page.context().waitForEvent("page"), boton.click()]);
  await pestana.close();

  // Desde otro dispositivo, el link de seguimiento no ofrece el mensaje ni muestra la dirección.
  const otro = await (await page.context().browser()!.newContext()).newPage();
  await otro.goto(page.url());
  await expect(otro.getByLabel(/^Código/)).toBeVisible();
  await expect(otro.getByRole("link", { name: /Enviar pedido por WhatsApp/ })).toHaveCount(0);
  await expect(otro.getByText("Manzana 5")).toHaveCount(0);

  const token = new URL(page.url()).pathname.split("/").at(-1);
  const items = await sql("SELECT i.product_name, i.quantity, i.sale_unit FROM order_item i JOIN customer_order o ON o.id = i.order_id WHERE o.public_token = $1 ORDER BY i.position", [token]);
  expect(items).toContainEqual({ product_name: "Jamón cocido", quantity: 6, sale_unit: "WEIGHT" });
});

/** Un .xlsx mínimo como el que guarda Excel: textos compartidos, números y una fila vacía. */
function xlsx(filas: (string | number)[][]): Buffer {
  const textos: string[] = [];
  const celda = (v: string | number, f: number, c: number) => {
    const ref = `${String.fromCharCode(65 + c)}${f}`;
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="s"><v>${textos.push(v) - 1}</v></c>`;
  };
  const hoja = filas.map((f, i) => (f.length ? `<row r="${i + 1}">${f.map((v, c) => celda(v, i + 1, c)).join("")}</row>` : "")).join("");
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  return Buffer.from(
    zipSync({
      "xl/workbook.xml": strToU8(`<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Lista" sheetId="1" r:id="rId7"/></sheets></workbook>`),
      "xl/_rels/workbook.xml.rels": strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Target="worksheets/sheet3.xml"/></Relationships>'),
      "xl/worksheets/sheet3.xml": strToU8(`<worksheet ${ns}><sheetData>${hoja}</sheetData></worksheet>`),
      "xl/sharedStrings.xml": strToU8(`<sst ${ns}>${textos.map((t) => `<si><t>${t}</t></si>`).join("")}</sst>`),
    }),
  );
}

test("el encargado importa un Excel, revisa y después actualiza precios", async ({ page }) => {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill("manager@la-esquina.test");
  await page.getByLabel("Contraseña").fill(SEED);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin$/);
  await page.goto("/admin/menu");
  await page.getByRole("link", { name: "Importar" }).click();

  const subir = (filas: (string | number)[][]) => page.getByLabel("Planilla de productos").setInputFiles({ name: "lista.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: xlsx(filas) });
  await expect(page.getByRole("button", { name: "Elegir archivo" })).toBeEnabled();
  await subir([
    ["Código", "Producto", "Rubro", "Precio", "Unidad"],
    ["E2E-1", "Detergente e2e", CATEGORIA, 2400.5, "Unidad"],
    [],
    ["E2E-2", "Queso e2e", CATEGORIA, 11200, "Kg"],
    ["E2E-3", "Sin precio e2e", CATEGORIA, "", ""],
  ]);
  await expect(page.getByRole("heading", { name: "Revisá antes de guardar" })).toBeVisible();
  await expect(page.getByText("Fila 5:")).toBeVisible();
  await accesible(page, "revisión de la importación");
  await page.getByRole("button", { name: "Importar 2 productos" }).click();
  await expect(page.getByRole("status")).toContainText("2 nuevos");

  await page.getByLabel("O pegala desde Excel").fill("Código\tProducto\tPrecio\nE2E-2\tQueso e2e\t12.000");
  await page.getByRole("button", { name: "Revisar lo pegado" }).click();
  await page.getByText("Precios que cambian (1)").click();
  await expect(page.getByText(/\$\s11\.200 →/)).toBeVisible();
  await page.getByRole("button", { name: "Importar 1 producto" }).click();
  await expect(page.getByRole("status")).toContainText("1 actualizados");

  expect(await sql("SELECT name, price_cents, sale_unit FROM product WHERE code LIKE 'E2E-%' ORDER BY code")).toEqual([
    { name: "Detergente e2e", price_cents: 240_050, sale_unit: "UNIT" },
    { name: "Queso e2e", price_cents: 60_000, sale_unit: "WEIGHT" },
  ]);
  expect(errores).toEqual([]);
});

test("el panel del market tiene buscador y categorías plegadas", async ({ page }) => {
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill("personal@demo-market.test");
  await page.getByLabel("Contraseña").fill(DEMO);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin$/);
  await page.goto("/admin/menu");
  await expect(page.getByRole("button", { name: /Limpieza/ })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("checkbox", { name: "Agotado" })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Buscar productos" }).fill("jamon cocido");
  const fila = page.getByRole("listitem").filter({ hasText: "Jamón cocido" });
  await expect(fila).toContainText(/\$\s14\.800 \/kg · Fiambrería/);
  await accesible(page, "menú del panel con buscador");
});
