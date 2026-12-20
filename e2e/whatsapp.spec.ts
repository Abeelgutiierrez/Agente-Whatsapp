import { test, expect } from "./fixtures";
test("conversación de WhatsApp → reserva → aviso en la vista negocio", async ({
  browser,
}) => {
  // Misma persona (misma sesión de demo) con el móvil y el panel abiertos.
  const context = await browser.newContext();
  const request = context.request;
  await request.post("/api/admin", {
    data: { action: "reset", confirmation: "RESTABLECER" },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 1440, height: 1000 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  panel.on("pageerror", (e) => errors.push(e.message));
  await panel.goto("/demo?vista=negocio");
  await expect(
    panel.getByRole("heading", { name: "Hoy", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.goto("/demo?vista=cliente");
  const chat = page.getByRole("log", { name: "Conversación" });
  const replies = page.getByRole("group", { name: "Respuestas rápidas" });
  const input = page.getByLabel("Escribe un mensaje");
  // Texto libre: el asistente reconoce el servicio.
  await input.fill("Hola, quiero fisio");
  await input.press("Enter");
  await expect(chat).toContainText("Genial, Fisioterapia");
  await replies.getByRole("button").first().click();
  await expect(chat).toContainText("Tengo estas horas libres");
  await replies.getByRole("button").first().click();
  await expect(chat).toContainText("¿Cómo te llamas?");
  await expect(chat).not.toContainText("usa uno ficticio");
  await input.fill("Bruno Prueba WhatsApp");
  await input.press("Enter");
  await expect(chat).toContainText("¿A qué teléfono");
  await input.fill("000 987 655");
  await input.press("Enter");
  await expect(chat).toContainText("Repasamos tu cita");
  await expect(chat).toContainText("Al confirmar aceptas");
  await replies.getByRole("button", { name: "Sí, confirmar" }).click();
  await expect(chat).toContainText("Tu cita está confirmada");
  await expect(chat).toContainText(/Localizador: AR-/);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  // El panel del negocio (otra pestaña de la misma demo) recibe la notificación.
  await expect(panel.locator(".push")).toContainText(
    "Nueva reserva por WhatsApp",
    { timeout: 15000 },
  );
  await expect(panel.locator(".push")).toContainText("Bruno Prueba WhatsApp");
  await expect(panel.locator(".just-in")).toContainText(
    "Bruno Prueba WhatsApp",
  );
  // La conversación completa llega a Conversaciones, la primera y enlazada a la cita.
  await panel
    .getByRole("button", { name: "Conversaciones", exact: true })
    .click();
  const first = panel.locator(".inbox-item").first();
  await expect(first).toContainText("Bruno Prueba WhatsApp");
  await expect(first).toContainText("Reservada");
  const thread = panel.getByRole("log", { name: "Transcripción" });
  await expect(thread).toContainText("Hola, quiero fisio");
  await expect(thread).toContainText("Repasamos tu cita");
  await expect(thread).toContainText("Tu cita de Fisioterapia está confirmada");
  await expect(panel.locator(".conv-booking")).toContainText("Fisioterapia");
  // En el móvil aparece la hoja inferior que lleva al panel con la cita.
  const sheet = page.getByRole("dialog", {
    name: "Lo que le acaba de llegar al negocio",
  });
  await expect(sheet).toContainText(
    "Mira lo que le acaba de llegar al negocio",
  );
  await sheet.getByRole("button", { name: "Abrir el panel" }).click();
  await expect(page).toHaveURL(/vista=negocio/);
  await expect(page.locator(".just-in")).toContainText("Bruno Prueba WhatsApp");
  await expect(page.locator(".just-in")).toContainText("Hecha por el agente");
  expect(errors).toEqual([]);
  await context.close();
});
