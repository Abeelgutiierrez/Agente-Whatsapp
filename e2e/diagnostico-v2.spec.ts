import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("v2: entrada igual que el reel, demo de 6 pasos y formulario", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico-v2?utm_campaign=reel-v2");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("heading", {
      name: /Pruébalo con el nombre de tu negocio/i,
    }),
  ).toBeVisible();
  await page.waitForTimeout(600); // que acabe la animación de entrada
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  const create = page.getByRole("button", { name: /Crear mi demo/i });
  await expect(create).toBeDisabled();
  await page.getByLabel("¿Cómo se llama tu negocio?").fill("Peluquería Rosa");
  await page.getByRole("radio", { name: "Peluquería o estética" }).check();
  await create.click();
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByText("Paso 1 de 6")).toBeVisible();
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Paso siguiente" }).click();
  await expect(
    page.getByRole("heading", { name: "Si te necesita, te avisa." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Paso siguiente" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Y en tu panel ves cuánto dinero te ha traído.",
    }),
  ).toBeVisible();
  // Al recargar sigue en el mismo paso.
  await page.reload();
  await expect(page.getByText("Paso 6 de 6")).toBeVisible();
  await page.getByRole("button", { name: "Paso siguiente" }).click();
  await expect(
    page.getByRole("heading", { name: "¿Lo quieres así en Peluquería Rosa?" }),
  ).toBeVisible();
  await expect(page.getByText(/Te llamamos nosotros/)).toBeVisible();
  await page.getByLabel("Tu nombre").fill("Rosa Prueba");
  await page.getByLabel("Tu teléfono").fill("600 000 000");
  await page.getByRole("checkbox").check();
  const sent = page.waitForRequest("**/api/lead");
  await page.getByRole("button", { name: "Llamadme" }).click();
  const body = (await sent).postDataJSON();
  expect(body.origin).toBe("diagnostico-v2");
  expect(body.type).toBe("Peluquería / estética");
  expect(body.message).toContain("paso 6 de 6");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("v2: «Prefiero que me llaméis» lleva directo al formulario", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico-v2");
  await page.getByRole("button", { name: "Prefiero que me llaméis" }).click();
  await expect(page.getByLabel("Tu teléfono")).toBeVisible();
});

test("métricas: selector de versión y comparativa", async ({
  page,
  browser,
}) => {
  const campaign = `v2-${Date.now()}`;
  const visitor = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const v = await visitor.newPage();
  await v.goto(`/diagnostico-v2?utm_campaign=${campaign}`);
  await v.getByLabel("¿Cómo se llama tu negocio?").fill("Taller Prueba");
  await v.getByRole("button", { name: /Crear mi demo/i }).click();
  await expect(v.getByText("Paso 1 de 6")).toBeVisible();
  await v.waitForTimeout(500);
  await visitor.close();

  await page.goto("/metricas");
  await page.getByLabel("Contraseña").fill("clave-de-prueba");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(
    page.getByRole("heading", { name: "Comparativa de versiones" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Demo directa (v2)" }).click();
  await expect(page).toHaveURL(/version=v2/);
  await page.getByRole("link", { name: campaign }).click();
  const funnel = page.locator(".mx-funnel li");
  await expect(funnel.nth(1)).toContainText("Crean su demo");
  await expect(funnel.nth(0).locator("strong")).toHaveText("1");
  await expect(funnel.nth(1).locator("strong")).toHaveText("1");
});
