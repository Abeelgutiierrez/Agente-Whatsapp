import { test, expect, openBookingForm } from "./fixtures";
test("reserva móvil → agenda en otro navegador → hueco ocupado", async ({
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
  panel.on("pageerror", (error) =>
    console.error("Error navegador negocio:", error.message),
  );
  page.on("pageerror", (error) =>
    console.error("Error navegador cliente:", error.message),
  );
  await panel.goto("/demo?vista=negocio");
  await expect(
    panel.getByRole("heading", { name: "Hoy", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.goto("/demo?vista=cliente");
  await openBookingForm(page);
  await page.getByRole("button", { name: /Fisioterapia Recupera/ }).click();
  await page.locator(".calendar-week button:not([disabled])").first().click();
  const selected = await page.locator(".time-grid button").first().innerText();
  await page.locator(".time-grid button").first().click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Nombre y apellidos").fill("Alba Prueba Vertical");
  await page.getByLabel("Teléfono", { exact: true }).fill("000987654");
  await page.getByLabel(/Acepto que .* utilice estos datos/).check();
  await page.getByRole("button", { name: "Revisar mi cita" }).click();
  const freeByStart = async () => {
    const meta = (await (await request.get("/api/config")).json()).meta;
    const days = await (
      await request.get(
        `/api/availability?serviceId=fisio&from=${meta.now.slice(0, 10)}&days=7`,
      )
    ).json();
    const count: Record<string, number> = {};
    for (const d of days as { slots: { start: string }[] }[])
      for (const slot of d.slots)
        count[slot.start] = (count[slot.start] ?? 0) + 1;
    return count;
  };
  const before = await freeByStart();
  await page.getByRole("button", { name: "Confirmar mi reserva" }).click();
  await expect(
    page.getByRole("heading", { name: "¡Nos vemos pronto!" }),
  ).toBeVisible();
  // La reserva entra por el canal del agente y el panel salta a «Hoy».
  await expect(panel.locator(".just-in")).toContainText("Alba Prueba Vertical");
  const code = await page.locator(".ticket-top strong").innerText();
  await page.reload();
  await page
    .getByRole("button", { name: "Consultar o gestionar mi cita" })
    .click();
  await page.getByLabel("Localizador", { exact: true }).fill(code);
  await page.getByLabel("Teléfono", { exact: true }).fill("000987654");
  await page
    .getByRole("button", { name: "Consultar cita", exact: true })
    .click();
  await expect(page.locator(".manage-result")).toContainText("Fisioterapia");
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  await openBookingForm(page);
  await page.getByRole("button", { name: /Fisioterapia Recupera/ }).click();
  await page.locator(".calendar-week button:not([disabled])").first().click();
  // La plaza reservada ya no se ofrece: a esa hora queda un profesional libre menos.
  const after = await freeByStart();
  const state = await (await request.get("/api/business")).json();
  const bookedStart = state.bookings.find(
    (b: { clientId: string }) =>
      state.clients.find((c: { id: string }) => c.id === b.clientId)?.name ===
      "Alba Prueba Vertical",
  ).start;
  expect(after[bookedStart] ?? 0).toBe(before[bookedStart] - 1);
  if (before[bookedStart] === 1)
    await expect(
      page.locator(".time-grid button").filter({ hasText: selected }),
    ).toHaveCount(0);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({
    path: "test-results/client-mobile.png",
    fullPage: true,
  });
  await panel.screenshot({
    path: "test-results/business-desktop.png",
    fullPage: true,
  });
  await context.close();
});
