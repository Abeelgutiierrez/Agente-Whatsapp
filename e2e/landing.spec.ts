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
  await page.getByLabel("Nombre del negocio").fill("Clínica Sol");
  await page.getByRole("button", { name: "Crear mi demo" }).click();
  await expect(
    page.getByRole("button", { name: "A la vez", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".demo-home")).toContainText("Clínica Sol");
  await page.getByRole("button", { name: "Solo negocio", exact: true }).click();
  await expect(page).toHaveURL(/vista=negocio/);
  await page.getByRole("button", { name: "Solo cliente", exact: true }).click();
  await expect(page).toHaveURL(/vista=cliente/);
});

test("el HTML público no tiene placeholders y WhatsApp va a nuestro número", async ({
  request,
}) => {
  for (const path of pages) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/\[[A-ZÁÉÍÓÚÑ_]+[^\]]*\]/);
    const numbers = [...html.matchAll(/wa\.me\/(\d+)/g)].map((m) => m[1]);
    expect(numbers.length, path).toBeGreaterThan(0);
    expect(new Set(numbers), path).toEqual(new Set(["34640741808"]));
    expect(html).toContain("Alejandro Mora");
    expect(html).toContain("Abel Gutierrez");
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

test("contactos directos a WhatsApp y formulario final con plan B", async ({
  page,
}) => {
  await page.goto("/");
  for (const id of ["header", "oferta", "equipo-whatsapp", "software-a-medida"])
    await expect(page.locator(`[data-cta="${id}"]`)).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/34640741808\?text=/,
    );
  const form = page.locator("#contacto form");
  await form.getByLabel("Nombre *").fill("Marta Prueba");
  await form.getByLabel("Nombre del negocio *").fill("Clínica Prueba");
  await form.getByLabel("Tipo de negocio").selectOption("Clínica");
  await form.getByLabel("Teléfono *").fill("600 000 000");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Quiero que me contactéis" }).click();
  // Sin webhook configurado: aviso amable y envío por WhatsApp con los datos.
  const alert = form.getByRole("alert");
  await expect(alert).toContainText("Escríbenos por WhatsApp");
  await expect(
    alert.getByRole("link", { name: "Enviarlo por WhatsApp" }),
  ).toHaveAttribute("href", /wa\.me\/34640741808\?text=.*Marta%20Prueba/);
});

test("Ver vídeo solo aparece en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator('[data-cta="hero-video"]')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-cta="hero-video"]')).toBeVisible();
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

test("desde una landing de sector, la demo llega con el sector elegido", async ({
  page,
}) => {
  await page.goto("/talleres");
  await page.locator('[data-cta="hero-demo"]').click();
  await expect(page).toHaveURL(/\/demo\?sector=taller$/);
  await expect(page.getByRole("radio", { name: "Taller" })).toBeChecked();
  await page.getByLabel("Nombre del negocio").fill("Talleres Prueba");
  await page.getByRole("button", { name: "Crear mi demo" }).click();
  await page.getByRole("button", { name: "Solo negocio", exact: true }).click();
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(page.locator(".cal").first()).toContainText(/Pre-ITV|Cambio/);

});
