import { expect, test, type Page } from "@playwright/test";

/**
 * Menú público y carrito (Fase 4) sobre el piloto Hawken's Food de la base local (`npm run db:piloto`).
 * La hora se fija con el reloj de Playwright: el piloto es de muestra y no cierra; el horario se prueba con La Esquina.
 */

const SLUG = "/hawkens-food";
const ABIERTO = new Date("2026-10-21T21:00:00-03:00");
const CERRADO = new Date("2026-10-21T15:00:00-03:00");
const ANCHOS = [360, 390, 768, 1024, 1440];

/** "$ 22.000" con el espacio duro que usa Intl. */
const pesos = (texto: string) => new RegExp(texto.replace("$ ", "\\$\\s"));

async function abrirMenu(page: Page, hora = ABIERTO) {
  await page.clock.setFixedTime(hora);
  await page.goto(SLUG);
  await expect(page.getByRole("heading", { level: 1, name: "Hawken's Food" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SLUG);
  // Sin carrito guardado y con la precarga ya vista.
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("menu:precarga:hawkens-food", "1");
  });
});

test("armar un pedido con opciones, editarlo en el carrito y que sobreviva a recargar", async ({ page }) => {
  await abrirMenu(page);
  await expect(page.getByText("Abierto", { exact: true })).toBeVisible();

  // Producto con opciones: hoja inferior con el grupo obligatorio ya elegido.
  await page.getByRole("button", { name: "Agregar Cheesse" }).click();
  const hoja = page.getByRole("dialog", { name: "Cheesse" });
  await expect(hoja.getByRole("radio", { name: "Simple" })).toBeChecked();
  await hoja.getByText("Doble").click();
  await expect(hoja.getByRole("button", { name: /Agregar/ })).toHaveText(pesos("$ 10.000"));
  await hoja.getByRole("button", { name: /Agregar/ }).click();
  await expect(hoja).toBeHidden();

  // Producto sin opciones: un toque lo agrega.
  await page.getByRole("button", { name: "Agregar Hamburguesa Billy" }).click();
  const barra = page.getByRole("link", { name: /Ver carrito/ });
  await expect(barra).toContainText("2 productos");
  await expect(barra).toContainText(pesos("$ 22.000"));

  await barra.click();
  await expect(page).toHaveURL(`${SLUG}/carrito`);
  // Next conserva el menú oculto en la página, y sus tarjetas también dicen "Doble".
  await expect(page.getByText("Doble").filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText("Subtotal").locator("..")).toContainText(pesos("$ 22.000"));

  await page.getByRole("button", { name: "Sumar uno de Hamburguesa Billy" }).click();
  await expect(page.getByText("Subtotal").locator("..")).toContainText(pesos("$ 34.000"));

  // Editar las opciones desde el carrito.
  await page.getByRole("button", { name: "Editar" }).click();
  const edicion = page.getByRole("dialog", { name: "Cheesse" });
  await expect(edicion.getByRole("radio", { name: "Doble" })).toBeChecked();
  await edicion.getByText("Triple").click();
  await edicion.getByRole("button", { name: /Guardar/ }).click();
  // Mientras el diálogo se cierra, "Triple" todavía se ve adentro: se espera a que desaparezca.
  await expect(edicion).toBeHidden();
  await expect(page.getByText("Triple").filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText("Subtotal").locator("..")).toContainText(pesos("$ 35.000"));

  await page.reload();
  await expect(page.getByText("Subtotal").locator("..")).toContainText(pesos("$ 35.000"));

  await page.getByRole("button", { name: "Quitar Cheesse" }).click();
  await page.getByRole("button", { name: "Quitar Hamburguesa Billy" }).click();
  await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
});

test("fuera de horario el menú queda en lectura y dice cuándo abre", async ({ page }) => {
  await page.clock.setFixedTime(CERRADO);
  await page.goto("/la-esquina");
  await expect(page.getByText("Cerrado")).toBeVisible();
  await expect(page.getByText("Abre hoy a las 19:30")).toBeVisible();
  await expect(page.locator("main h3").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Agregar / })).toHaveCount(0);
});

test("un local de muestra se puede probar a cualquier hora", async ({ page }) => {
  await abrirMenu(page, CERRADO);
  await expect(page.getByText("pedí a cualquier hora")).toBeVisible();
  await page.getByRole("button", { name: "Agregar Hamburguesa Billy" }).click();
  await expect(page.getByRole("link", { name: /Ver carrito/ })).toContainText("1 producto");
});

test("si el precio cambió desde que se armó el carrito, lo avisa y deja aceptar el nuevo", async ({ page }) => {
  await abrirMenu(page);
  await page.getByRole("button", { name: "Agregar Hamburguesa Billy" }).click();
  // Simula un carrito armado cuando la Billy costaba $ 10.000.
  await page.evaluate(() => {
    const clave = "carrito:hawkens-food";
    const carrito = JSON.parse(localStorage.getItem(clave)!);
    carrito.items[0].unitCents = 1_000_000;
    localStorage.setItem(clave, JSON.stringify(carrito));
  });
  await page.goto(`${SLUG}/carrito`);
  const aviso = page.getByRole("alert").filter({ hasText: "El menú cambió" });
  await expect(aviso).toBeVisible();
  await expect(page.getByText(/Antes .* ahora .* c\/u/)).toBeVisible();
  await page.getByRole("button", { name: "Aceptar precios nuevos" }).click();
  await expect(aviso).toBeHidden();
});

test("un negocio que no existe muestra la página de no encontrado", async ({ page }) => {
  await page.goto("/no-existe-este-local");
  await expect(page.getByText("No encontramos esta página")).toBeVisible();
});

for (const ancho of ANCHOS) {
  test(`sin scroll horizontal y con objetivos táctiles de 44 px a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await abrirMenu(page);
    await page.getByRole("button", { name: "Agregar Hamburguesa Billy" }).click();

    for (const ruta of [SLUG, `${SLUG}/carrito`]) {
      await page.goto(ruta);
      await expect(page.locator("main")).toBeVisible();
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(desborde, `${ruta} a ${ancho} px`).toBeLessThanOrEqual(0);

      const chicos = await page.evaluate(() =>
        [...document.querySelectorAll("main button, main a, nav a, body > div a")]
          .filter((el) => (el as HTMLElement).offsetParent !== null)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { texto: (el as HTMLElement).innerText || el.getAttribute("aria-label"), alto: r.height, ancho: r.width };
          })
          // Medio píxel de tolerancia: el layout con decimales da 43,9999 en botones de 44.
          .filter((r) => r.alto < 43.5 || r.ancho < 43.5),
      );
      expect(chicos, `${ruta} a ${ancho} px`).toEqual([]);
    }
  });
}

for (const slug of ["bauty-burger", "hawkens-food"]) {
  test(`${slug}: el logo se arma una sola vez, aterriza en el encabezado y se saltea con un toque`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${slug}`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const precarga = page.locator(".precarga");
    const titulo = page.getByRole("heading", { level: 1 });
    await expect(precarga).toBeVisible();
    await expect(precarga).toHaveAttribute("data-vuela", ""); // midió el encabezado: el logo vuela hasta ahí
    await expect(precarga).toBeHidden({ timeout: 8000 });
    await expect(titulo).toBeVisible();

    await page.reload();
    await expect(titulo).toBeVisible();
    await expect(precarga).toBeHidden();

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(precarga).toBeVisible();
    await precarga.click();
    await expect(precarga).toBeHidden({ timeout: 1000 });
    await expect(titulo).toBeVisible();

    // Con menos movimiento no aparece nunca.
    await page.evaluate(() => localStorage.clear());
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(titulo).toBeVisible();
    await expect(precarga).toBeHidden();
  });
}

test("un local sin portada propia abre directo, sin cartel", async ({ page }) => {
  await page.goto("/demo-pizzeria");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".precarga")).toHaveCount(0);
});

test("la portada a pantalla completa da paso al menú y no se repite al volver del carrito", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.clock.setFixedTime(new Date("2026-12-29T22:00:00-03:00"));
  await page.addInitScript(() => localStorage.setItem("menu:precarga:bauty-burger", "1"));
  await page.goto("/bauty-burger");
  const alto = () => page.evaluate(() => Math.round(window.scrollY));
  const pedir = page.getByRole("link", { name: "Hacé tu pedido" });
  await expect(pedir).toBeInViewport();
  await pedir.click();
  await expect.poll(alto).toBe(740);
  await expect(page.locator(".portada")).toHaveCSS("visibility", "hidden");

  // Un gesto corto alcanza: se completa solo, para los dos lados.
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, -120);
  await expect.poll(alto).toBe(0);
  await page.mouse.wheel(0, 120);
  await expect.poll(alto).toBe(740);

  await page.getByRole("button", { name: "Agregar Lata de Pepsi" }).click();
  await page.getByRole("link", { name: /Ver carrito/ }).click();
  await page.getByRole("link", { name: "Volver al menú" }).click();
  await expect(page).toHaveURL(/bauty-burger$/);
  await expect.poll(alto).toBeGreaterThanOrEqual(740);
});
