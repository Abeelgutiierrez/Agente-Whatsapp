import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const INSTAGRAM_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0";

test("desde Instagram la web lleva al diagnóstico; ?web=1 ve la portada", async ({
  browser,
}) => {
  const context = await browser.newContext({ userAgent: INSTAGRAM_UA });
  const page = await context.newPage();
  await page.goto("/?utm_campaign=reel-noche");
  await expect(page).toHaveURL(/\/diagnostico\?utm_campaign=reel-noche$/);
  await page.goto("/clinicas");
  await expect(page).toHaveURL(/\/diagnostico\?sector=clinica$/);
  await expect(page.getByRole("radio", { name: "Clínica" })).toBeChecked();
  await page.goto("/?web=1");
  await expect(page).toHaveURL(/\/\?web=1$/);
  await context.close();
});

test("las antiguas /demo-interactiva y /diagnostico-v2 redirigen al diagnóstico; la portada no", async ({
  page,
}) => {
  await page.goto("/diagnostico-v2?utm_campaign=reel-v2");
  await expect(page).toHaveURL(/\/diagnostico\?utm_campaign=reel-v2$/);
  await expect(
    page.getByRole("heading", { name: /Pruébalo con el nombre de/ }),
  ).toBeVisible();
  await page.goto("/demo-interactiva?gancho=noche&utm_campaign=reel-1");
  await expect(page).toHaveURL(/\/diagnostico\?utm_campaign=reel-1$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
});

async function answerAll(page: Page) {
  await page.getByRole("button", { name: "Peluquería o estética" }).click();
  await page.getByRole("button", { name: "Entre 15 y 30" }).click();
  await page.getByRole("button", { name: "Bastantes" }).click();
  await page.getByRole("button", { name: "Entre 3 y 5" }).click();
  await page.getByLabel("Nombre del negocio").fill("Peluquería Rosa");
  await page.getByRole("button", { name: /Ver mi diagnóstico/ }).click();
}

test("diagnóstico: preguntas, estimación, historia y contacto con las respuestas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico-old");
  await expect(
    page.getByRole("heading", { name: /Cuéntame de tu negocio/ }),
  ).toBeVisible();
  await page.waitForTimeout(600); // que acabe la animación de entrada
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await answerAll(page);
  // 22 × 0,45 × 0,2 × 22 × 28 € + 4 × 4 × 0,5 × 28 € ≈ 1.444 € → «1.400 €»
  await expect(page.getByText("1.400 €", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Ver cómo lo soluciono/ }).click();
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(
    page.getByText("De tus ~22 WhatsApp al día, bastantes te llegan así."),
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
    page.getByRole("heading", {
      name: "¿Recuperamos esos 1.400 € al mes en Peluquería Rosa?",
    }),
  ).toBeVisible();
  // WhatsApp abre en la misma pestaña (funciona en el navegador de Instagram).
  const wa = page.getByRole("link", {
    name: /Prefiero escribiros por WhatsApp/,
  });
  await expect(wa).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/34640741808\?text=/,
  );
  await expect(wa).not.toHaveAttribute("target", /.*/);
  await page.getByLabel("Tu nombre").fill("Rosa Prueba");
  await page.getByLabel("Tu teléfono").fill("600 000 000");
  await page.getByRole("button", { name: "Llamadme" }).click();
  await expect(page.locator(".sd-error")).toContainText("privacidad");
  await page.getByRole("checkbox").check();
  const sent = page.waitForRequest("**/api/lead");
  await page.getByRole("button", { name: "Llamadme" }).click();
  const body = (await sent).postDataJSON();
  expect(body.origin).toBe("diagnostico");
  expect(body.callback).toBe("ahora");
  expect(body.type).toBe("Peluquería / estética");
  expect(body.message).toContain(
    "WhatsApp al día: entre 15 y 30 · cerrado u ocupado: bastantes · ausencias a la semana: entre 3 y 5 · pérdida estimada: ~1.400 €/mes",
  );
  // Sin correo configurado en las pruebas: los mismos datos, por WhatsApp.
  const fallback = page
    .locator(".sd-error")
    .getByRole("link", { name: "Enviarlo por WhatsApp" });
  await expect(fallback).toHaveAttribute(
    "href",
    /Rosa%20Prueba.*600%20000%20000.*p%C3%A9rdida%20estimada/,
  );
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("el progreso se guarda: al recargar sigue donde estaba", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico-old");
  await page.getByRole("button", { name: "Taller" }).click();
  await page.getByRole("button", { name: "Entre 5 y 15" }).click();
  await expect(page.getByText("3 de 5")).toBeVisible();
  await page.reload();
  await expect(page.getByText("3 de 5")).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: /Cuántos te llegan cuando estás cerrado/,
    }),
  ).toBeVisible();
  // Atrás conserva lo ya respondido.
  await page.getByRole("button", { name: "Pregunta anterior" }).click();
  await expect(
    page.getByRole("button", { name: "Entre 5 y 15" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Entre 5 y 15" }).click();
  await page.getByRole("button", { name: "Algunos" }).click();
  await page.getByRole("button", { name: "1 o 2" }).click();
  await page.getByLabel("Nombre del negocio").fill("Talleres Prueba");
  await page.getByRole("button", { name: /Ver mi diagnóstico/ }).click();
  await expect(
    page.getByText(/Talleres Prueba podría estar perdiendo/),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText(/Talleres Prueba podría estar perdiendo/),
  ).toBeVisible();
  await page.getByRole("button", { name: /Ver cómo lo soluciono/ }).click();
  await page.getByRole("button", { name: "Pausar" }).click();
  await page.getByRole("button", { name: "Paso siguiente" }).click();
  await page.getByRole("button", { name: "Paso siguiente" }).click();
  await expect(page.getByText("Paso 3 de 8")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Paso 3 de 8")).toBeVisible();
  await page.getByRole("button", { name: "Lo quiero" }).click();
  await page.getByLabel("Tu teléfono").fill("611 222 333");
  await page.reload();
  await expect(page.getByLabel("Tu teléfono")).toHaveValue("611 222 333");
  // «Empezar de nuevo» borra lo guardado.
  await page
    .getByRole("button", { name: "Empezar el diagnóstico de nuevo" })
    .click();
  await expect(page.getByText("1 de 5")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 de 5")).toBeVisible();
});
