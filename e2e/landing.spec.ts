import { expect, test } from "@playwright/test";

test("landing: vídeo, acceso a la demo y elección de vista", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Ver cómo funciona/ }),
  ).toBeVisible();
  await page.locator('[data-cta="hero-demo"]').click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(
    page.getByRole("heading", { name: "¿Cómo quieres verlo?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Soy el negocio/ }).click();
  await expect(page).toHaveURL(/vista=negocio/);
  await expect(
    page.getByRole("button", { name: "Vista negocio", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Vista cliente", exact: true })
    .click();
  await expect(page).toHaveURL(/vista=cliente/);
});

for (const [width, height] of [
  [1440, 900],
  [375, 740],
]) {
  test(`landing ${width}px: contacto por WhatsApp sin hacer scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const contact = page.locator('a[href^="https://wa.me/"]:visible');
    let inView = 0;
    for (const link of await contact.all()) {
      const box = await link.boundingBox();
      if (box && box.y >= 0 && box.y + box.height <= height) inView++;
    }
    expect(inView).toBeGreaterThan(0);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
  });
}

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
    "header-hablemos",
    "hero-whatsapp",
    "hero-demo",
    "oferta",
    "cta-final",
    "flotante",
  ])
    await expect(page.locator(`[data-cta="${id}"]`)).toHaveCount(1);
  const faq = page.locator(".lp-faq details").first();
  await faq.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(faq).toHaveAttribute("open", "");
});
