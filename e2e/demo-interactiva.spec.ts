import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const INSTAGRAM_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0";

test("quien llega desde Instagram va a la demo interactiva; ?web=1 ve la portada", async ({
  browser,
}) => {
  const context = await browser.newContext({ userAgent: INSTAGRAM_UA });
  const page = await context.newPage();
  await page.goto("/?utm_campaign=reel-noche");
  await expect(page).toHaveURL(/\/demo-interactiva\?utm_campaign=reel-noche$/);
  await page.goto("/clinicas");
  await expect(page).toHaveURL(/\/demo-interactiva\?sector=clinica$/);
  await expect(page.getByRole("radio", { name: "Clínica" })).toBeChecked();
  await page.goto("/?web=1");
  await expect(page).toHaveURL(/\/\?web=1$/);
  await context.close();
});

test("la portada normal no redirige y la demo interactiva no se indexa", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/demo-interactiva?gancho=noche");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("heading", { name: /cuando ya has cerrado/ }),
  ).toBeVisible();
});

test("demo interactiva: historia, tarjeta de en medio y formulario de llamada", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo-interactiva");
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await page.getByLabel("¿Cómo se llama tu negocio?").fill("Peluquería Rosa");
  await page.getByRole("radio", { name: "Peluquería o estética" }).check();
  await page.getByRole("button", { name: /Ver mi demo/ }).click();
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(
    page.getByRole("heading", {
      name: /Son las 23:40 y Peluquería Rosa ya ha cerrado/,
    }),
  ).toBeVisible();
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Paso siguiente" }).click();
  // Paso 5: la tarjeta de en medio, con su nombre.
  const card = page.getByRole("complementary", {
    name: "¿Lo quieres en tu negocio?",
  });
  await expect(card).toContainText("¿Te imaginas esto en Peluquería Rosa?");
  await card.getByRole("button", { name: "Sí, quiero información" }).click();

  await expect(
    page.getByRole("heading", { name: "¿Lo quieres así en Peluquería Rosa?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Prefiero escribiros por WhatsApp/ }),
  ).toHaveAttribute(
    "href",
    /wa\.me\/34640741808\?text=.*Peluquer%C3%ADa%20Rosa/,
  );
  await page.getByLabel("Tu nombre").fill("Rosa Prueba");
  await page.getByLabel("Tu teléfono").fill("600 000 000");
  await page.getByRole("button", { name: "Llamadme" }).click();
  await expect(page.locator(".sd-error")).toContainText("privacidad");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Llamadme" }).click();
  // Sin correo ni webhook configurados en las pruebas: avisa y ofrece WhatsApp.
  await expect(page.locator(".sd-error")).toContainText("WhatsApp");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});
