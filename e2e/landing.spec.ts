import { test, expect } from "./fixtures";

const pages = ["/", "/clinicas", "/talleres", "/peluquerias"];

test("landing: hero lleva a la demo, que abre en vista doble", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Ver cómo funciona/ }),
  ).toBeVisible();
  await page.locator('[data-cta="hero-demo"]').click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(
    page.getByRole("button", { name: "A la vez", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Solo negocio", exact: true }).click();
  await expect(page).toHaveURL(/vista=negocio/);
  await page.getByRole("button", { name: "Solo cliente", exact: true }).click();
  await expect(page).toHaveURL(/vista=cliente/);
});

test("el HTML público no tiene placeholders ni enlaces de WhatsApp", async ({
  request,
}) => {
  for (const path of pages) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/\[[A-ZÁÉÍÓÚÑ_]+[^\]]*\]/);
    expect(html, path).not.toContain("wa.me");
  }
});

for (const [width, height] of [
  [1440, 900],
  [375, 740],
]) {
  test(`landing ${width}px: contacto y demo visibles sin hacer scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const id of ["header", "hero-demo"]) {
      const box = await page.locator(`[data-cta="${id}"]`).boundingBox();
      expect(box && box.y + box.height <= height, id).toBe(true);
    }
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
  });
}

test("formulario de contacto: modal, validación y aviso amable sin webhook", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-cta="header"]').click();
  const modal = page.getByRole("dialog", { name: "¿Hablamos?" });
  await expect(modal).toBeVisible();
  await modal.getByLabel("Nombre *").fill("Marta Prueba");
  await modal.getByLabel("Nombre del negocio *").fill("Clínica Prueba");
  await modal.getByLabel("Tipo de negocio").selectOption("Clínica");
  await modal.getByLabel("Teléfono *").fill("600 000 000");
  await modal.getByRole("checkbox").check();
  await modal.getByRole("button", { name: "Quiero que me contactéis" }).click();
  await expect(modal.getByRole("alert")).toContainText(
    "Inténtalo un poco más tarde",
  );
  // Sección propia al final de la página.
  await expect(page.locator("#contacto form")).toBeVisible();
});

test("landings por sector, secciones y CTAs medibles", async ({ page }) => {
  for (const [path, text] of [
    ["/", "Pensado para clínicas, talleres"],
    ["/clinicas", "Tus pacientes reservan"],
    ["/talleres", "manos en el motor"],
    ["/peluquerias", "con las tijeras"],
  ]) {
    await page.goto(path);
    await expect(page.locator(".lp-lead")).toContainText(text);
  }
  await page.goto("/");
  await expect(page).toHaveTitle(/Reservas por WhatsApp/);
  await expect(page.locator(".lp-hero .lp-kicker")).not.toContainText(
    "Software a medida",
  );
  for (const id of [
    "header",
    "hero-demo",
    "hero-video",
    "oferta",
    "cta-final-demo",
    "flotante",
  ])
    await expect(page.locator(`[data-cta="${id}"]`)).toHaveCount(1);
});
