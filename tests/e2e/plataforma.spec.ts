import "dotenv/config";
import AxeBuilder from "@axe-core/playwright";
import { hash } from "@node-rs/argon2";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

/**
 * Plataforma (Fase 10): ingreso aparte, alta de un local, pago, suspensión y soporte. Crea su propio
 * usuario de plataforma y un local `e2e-pf-*`, y los borra al final. Necesita los demos (dueño de demo-ada).
 */
const CLAVE = process.env.DEMO_PASSWORD ?? "";
const EMAIL = "e2e@plataforma.test";
const SLUG = `e2e-pf-${Date.now().toString(36)}`;
test.skip(!CLAVE, "Falta DEMO_PASSWORD en .env");

async function sql(consulta: string, valores: unknown[] = []) {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    return await cliente.query(consulta, valores);
  } finally {
    await cliente.end();
  }
}

test.beforeAll(async () => {
  const passwordHash = await hash(CLAVE, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  await sql(
    `INSERT INTO platform_admin (email, name, password_hash, updated_at) VALUES ($1, 'Admin e2e', $2, now())
     ON CONFLICT (email) DO UPDATE SET password_hash = $2, is_active = true`,
    [EMAIL, passwordHash],
  );
  await sql("DELETE FROM rate_limit_hit WHERE key LIKE 'plataforma-%' OR key LIKE 'login-%'");
});

test.afterAll(async () => {
  const ids = (await sql("SELECT id FROM business WHERE slug LIKE 'e2e-pf-%'")).rows.map((r) => r.id);
  if (ids.length) {
    await sql("DELETE FROM session WHERE user_id IN (SELECT id FROM app_user WHERE business_id = ANY($1::uuid[]))", [ids]);
    for (const tabla of ["audit_log", "app_user", "opening_hour"]) await sql(`DELETE FROM ${tabla} WHERE business_id = ANY($1::uuid[])`, [ids]);
    await sql("DELETE FROM business WHERE id = ANY($1::uuid[])", [ids]);
  }
  await sql("DELETE FROM platform_admin WHERE email = $1", [EMAIL]);
});

async function revisar(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test("una sesión del panel de un local no entra a la plataforma", async ({ page }) => {
  await page.goto("/admin/ingresar");
  await page.getByLabel("Email").fill("dueno@demo-ada.test");
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/admin\/menu$/);
  expect((await page.request.get("/api/v1/platform/businesses")).status()).toBe(401);
  await page.goto("/plataforma");
  await expect(page).toHaveURL(/\/plataforma\/ingresar$/);
  // Y con datos del panel tampoco se ingresa.
  await page.getByLabel("Email").fill("dueno@demo-ada.test");
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("Datos incorrectos.")).toBeVisible();
});

test("alta de un local, pago, suspensión y soporte", async ({ page, browser }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/plataforma");
  await expect(page).toHaveURL(/\/plataforma\/ingresar$/);
  await revisar(page);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByRole("heading", { name: "Locales" })).toBeVisible();
  await revisar(page);

  await page.getByRole("link", { name: "Nuevo local" }).click();
  const visible = page.locator("main").filter({ visible: true });
  await visible.getByRole("textbox", { name: "Nombre" }).first().fill("Rotisería E2E");
  await visible.locator('input[aria-describedby="ayuda-slug"]').fill(SLUG);
  await visible.getByLabel("Caramelo").check();
  await visible.locator("input[name=dueno]").fill("Dueña E2E");
  await visible.locator("input[name=email]").fill(`duena@${SLUG}.test`);
  await visible.locator("input[name=abono]").fill("25.000");
  await revisar(page);
  await visible.getByRole("button", { name: "Crear local" }).click();
  const temporal = (await page.locator(".select-all").filter({ visible: true }).textContent())!.trim();
  expect(temporal).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/);

  await page.getByRole("link", { name: "Ver la ficha del local" }).click();
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByLabel("Meses que cubre").fill("3");
  await expect(page.getByLabel("Monto, en pesos")).toHaveValue("75000");
  await page.getByRole("button", { name: "Guardar pago" }).click();
  await expect(page.getByText(/Registró un pago de \$\s75\.000/)).toBeVisible();
  await revisar(page);

  await page.getByRole("button", { name: "Suspender el local" }).click();
  await page.getByLabel(/Motivo/).fill("Prueba e2e");
  await page.getByRole("button", { name: "Suspender", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reactivar el local" })).toBeVisible();

  // El menú se ve, pero avisa que no toma pedidos; el dueño ve el aviso en su panel.
  const cliente = await (await browser.newContext()).newPage();
  await cliente.goto(`/${SLUG}`);
  await expect(cliente.getByText("Por ahora no estamos tomando pedidos.").first()).toBeVisible();
  const dueno = await (await browser.newContext()).newPage();
  await dueno.goto("/admin/ingresar");
  await dueno.getByLabel("Email").fill(`duena@${SLUG}.test`);
  await dueno.getByLabel("Contraseña").fill(temporal);
  await dueno.getByRole("button", { name: "Ingresar" }).click();
  await expect(dueno.getByText("El local está suspendido.")).toBeVisible();
  // El aviso se lee bien también en el estilo oscuro (Caramelo y Nocturno usan otra paleta).
  const contraste = await new AxeBuilder({ page: dueno }).withRules(["color-contrast"]).analyze();
  expect(contraste.violations).toEqual([]);

  // Soporte: contraseña nueva; la sesión abierta del dueño se cierra.
  await page.getByRole("button", { name: "Contraseña nueva" }).click();
  await page.getByRole("button", { name: "Sí, generar" }).click();
  await expect(page.getByText(`Datos de ingreso de duena@${SLUG}.test`).filter({ visible: true })).toBeVisible();
  expect((await dueno.request.get("/api/v1/admin/users")).status()).toBe(401);

  await page.reload();
  await page.getByRole("button", { name: "Reactivar el local" }).click();
  await expect(page.getByRole("button", { name: "Suspender el local" })).toBeVisible();
  await cliente.reload();
  await expect(cliente.getByText("Por ahora no estamos tomando pedidos.")).toHaveCount(0);
});
