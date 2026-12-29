import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

/** El personal carga un pedido de WhatsApp desde el celular y la comanda sale sola por la impresora. */

const CLAVE = process.env.SEED_PASSWORD ?? "";
const CAPTURAS = process.env.CAPTURAS;
const NOMBRE = "Prueba manual e2e";

async function sql<T = Record<string, unknown>>(consulta: string, valores: unknown[] = []): Promise<T[]> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    return (await cliente.query(consulta, valores)).rows as T[];
  } finally {
    await cliente.end();
  }
}
async function limpiar() {
  const mios = "SELECT id FROM customer_order WHERE customer_name = $1";
  await sql(`DELETE FROM order_item_option WHERE order_item_id IN (SELECT id FROM order_item WHERE order_id IN (${mios}))`, [NOMBRE]);
  await sql(`DELETE FROM order_item WHERE order_id IN (${mios})`, [NOMBRE]);
  await sql(`DELETE FROM order_status_history WHERE order_id IN (${mios})`, [NOMBRE]);
  await sql(`DELETE FROM audit_log WHERE entity_id IN (SELECT id::text FROM (${mios}) p)`, [NOMBRE]);
  await sql("DELETE FROM customer_order WHERE customer_name = $1", [NOMBRE]);
}
test.beforeAll(async () => {
  test.skip(!CLAVE, "Falta SEED_PASSWORD en .env");
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'login-%'");
  await limpiar();
});
test.afterAll(limpiar);

async function revisar(page: Page, pantalla: string) {
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${pantalla}.png`, fullPage: true });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.html} ${n.failureSummary}`).join(" | ")}`), pantalla).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pantalla}: desborde`).toBeLessThanOrEqual(0);
}

/** Impresora de mentira: la que se eligió queda autorizada al recargar, como en Chrome. */
function simularImpresora() {
  const estado = window as unknown as { rota?: boolean };
  let writable: WritableStream | null = null;
  const puerto = {
    get writable() {
      return writable;
    },
    async open() {
      if (estado.rota) throw new Error("apagada");
      writable = new WritableStream({
        write(datos: Uint8Array) {
          if (estado.rota) throw new Error("apagada");
          const salidas = JSON.parse(localStorage.getItem("prueba:papel") ?? "[]") as string[];
          localStorage.setItem("prueba:papel", JSON.stringify([...salidas, String.fromCharCode(...datos)]));
        },
      });
    },
    async close() {
      writable = null;
    },
  };
  Object.defineProperty(navigator, "serial", {
    value: {
      getPorts: async () => (localStorage.getItem("prueba:elegida") ? [puerto] : []),
      requestPort: async () => (localStorage.setItem("prueba:elegida", "1"), puerto),
    },
  });
}
const papel = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("prueba:papel") ?? "[]") as string[]);

test("cargar un pedido de WhatsApp desde el celular e imprimirlo solo, una única vez", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(simularImpresora);
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill("staff@la-esquina.test");
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin\/(?!ingresar)|\/admin$/);

  // La impresora de este celular.
  await page.goto("/admin/ajustes/impresora");
  const automatica = page.getByLabel(/Imprimir la comanda automáticamente/);
  await expect(automatica).toBeDisabled();
  await page.getByRole("button", { name: "Elegir impresora" }).click();
  await page.getByRole("button", { name: "Imprimir prueba" }).click();
  await expect(page.getByText("Mandamos la prueba a la impresora.")).toBeVisible();
  await automatica.click();
  await expect(automatica).toBeChecked();
  expect(await papel(page)).toHaveLength(1);
  await revisar(page, "impresora");

  // Los productos.
  await page.goto("/admin");
  await expect(page.getByRole("link", { name: "Imprime al confirmar" })).toBeVisible();
  await page.getByRole("link", { name: "Nuevo pedido" }).click();
  await page.getByRole("searchbox", { name: "Buscar un producto" }).fill("gaseosa");
  await page.getByRole("button", { name: "Agregar Gaseosa 1,5 L" }).click();
  await page.getByRole("searchbox", { name: "Buscar un producto" }).fill("milanesa napolitana");
  await page.getByRole("button", { name: "Agregar Milanesa napolitana" }).click();
  const hoja = page.getByRole("dialog", { name: "Milanesa napolitana" });
  await hoja.getByText("Papas fritas").click();
  await hoja.getByPlaceholder(/bien cocida/).fill("cortada en cuatro");
  await hoja.getByRole("button", { name: /^Agregar/ }).click();
  await expect(hoja).toBeHidden();
  await page.getByRole("button", { name: "Sumar Gaseosa 1,5 L" }).click();
  await revisar(page, "nuevo-productos");

  // Se fue a mirar el chat y el celular cerró el panel: el pedido sigue ahí.
  await page.reload();
  await expect(page.getByText(/Papas fritas · cortada en cuatro/)).toBeVisible();

  // Los datos.
  await page.getByRole("button", { name: /Continuar/ }).click();
  await expect(page.getByRole("button", { name: /Cargar pedido/ })).toBeEnabled(); // pasar de paso no lo carga
  await page.getByLabel("Nombre").fill(NOMBRE);
  await page.getByRole("button", { name: "Delivery" }).click();
  await page.getByRole("button", { name: /Cargar pedido/ }).click();
  await expect(page.getByText("Ingresá la dirección.")).toBeVisible();
  await page.getByLabel("Barrio").fill("Centro");
  await page.getByLabel("Dirección").fill("Muñecas 100");
  await page.getByRole("button", { name: "30 min" }).click();
  await revisar(page, "nuevo-datos");
  await page.getByRole("button", { name: /Cargar pedido/ }).click();

  // Entra confirmado y sale la comanda.
  await expect(page).toHaveURL(/\/admin$/);
  const tarjeta = page.getByRole("article").filter({ hasText: NOMBRE });
  await expect(tarjeta).toContainText("WhatsApp");
  await expect.poll(async () => (await papel(page)).length).toBe(2);
  const comanda = (await papel(page))[1];
  for (const parte of ["2 Gaseosa 1,5 L", "Papas fritas", "Nota: cortada en cuatro", NOMBRE, "Centro, Munecas 100", "DELIVERY"]) expect(comanda).toContain(parte);
  await revisar(page, "pedidos-con-impresora");

  // Recargar no la repite.
  await page.reload();
  await expect(tarjeta).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await papel(page)).toHaveLength(2);

  // Impresora apagada: avisa, y se puede reintentar.
  await page.evaluate(() => Object.assign(window, { rota: true }));
  await tarjeta.getByText(NOMBRE).click();
  await page.getByRole("dialog").getByRole("button", { name: "Imprimir" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Fijate que la impresora esté prendida" })).toBeVisible();
  await page.evaluate(() => Object.assign(window, { rota: false }));
  await page.getByRole("button", { name: /^Imprimir [A-Z0-9]{4}$/ }).click();
  await expect.poll(async () => (await papel(page)).length).toBe(3);
  await expect(page.getByText("Fijate que la impresora esté prendida")).toHaveCount(0);

  // El borrador quedó vacío.
  await page.getByRole("link", { name: "Nuevo pedido" }).click();
  await expect(page.getByRole("button", { name: /Continuar/ })).toHaveCount(0);
});
