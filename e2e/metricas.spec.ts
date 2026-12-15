import { test, expect } from "@playwright/test";

test("panel de métricas: contraseña y pasos del diagnóstico", async ({
  page,
  browser,
}) => {
  // Un visitante nuevo de una campaña concreta responde dos preguntas.
  const campaign = `e2e-${Date.now()}`;
  const visitor = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const v = await visitor.newPage();
  await v.goto(`/diagnostico?utm_source=instagram&utm_campaign=${campaign}`);
  await v.getByRole("button", { name: "Taller" }).click();
  await v.getByRole("button", { name: "Entre 5 y 15" }).click();
  await expect(v.getByText("3 de 5")).toBeVisible();
  await v.waitForTimeout(500); // que salgan los envíos (sendBeacon)
  await visitor.close();

  await page.goto("/metricas");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.getByLabel("Contraseña").fill("no-es-esta");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toContainText("Contraseña incorrecta");
  await page.getByLabel("Contraseña").fill("clave-de-prueba");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(
    page.getByRole("heading", { name: "Métricas del diagnóstico" }),
  ).toBeVisible();

  // Filtrado por su campaña: 1 visita que llega a la segunda pregunta.
  await page.getByRole("link", { name: campaign }).click();
  const funnel = page.locator(".mx-funnel li");
  await expect(funnel.nth(0)).toContainText("Entran en la página");
  await expect(funnel.nth(0).locator("strong")).toHaveText("1");
  await expect(funnel.nth(2).locator("strong")).toHaveText("1"); // mensajes
  await expect(funnel.nth(3).locator("strong")).toHaveText("0");

  // Un día concreto: hoy, con la gráfica por horas.
  await page.getByRole("link", { name: "Hoy", exact: true }).click();
  await expect(page).toHaveURL(/periodo=dia/);
  await expect(page).toHaveURL(/fecha=\d{4}-\d{2}-\d{2}/);
  await expect(
    page.getByRole("heading", { name: "Visitas por hora" }),
  ).toBeVisible();
  await expect(
    page.locator(".mx-funnel li").nth(0).locator("strong"),
  ).toHaveText("1");
  await page.getByRole("link", { name: "Día anterior" }).click();
  await expect(
    page.getByRole("heading", { name: "Ese día no hubo visitas" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByLabel("Contraseña")).toBeVisible();
});

test("el registro de pasos rechaza eventos que no son del diagnóstico", async ({
  request,
}) => {
  const ok = await request.post("/api/funnel", {
    data: {
      visitor: "11111111-1111-4111-8111-111111111111",
      event: "diagnostico:entrada",
    },
  });
  expect(ok.status()).toBe(204);
  const bad = await request.post("/api/funnel", {
    data: { visitor: "x", event: "otra-cosa" },
  });
  expect(bad.status()).toBe(400);
});
