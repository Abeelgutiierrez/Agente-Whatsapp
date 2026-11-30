import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test("vista doble: reserva en ≤ 6 toques y llega al panel en < 2 s con el wow", async ({
  page,
  request,
}) => {
  await request.post("/api/admin", {
    data: { action: "reset", confirmation: "RESTABLECER" },
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo");
  // Antes de nada, la demo pide el nombre y el tipo de negocio.
  await expect(
    page.getByRole("heading", { name: "¿Cómo se llama tu negocio?" }),
  ).toBeVisible();
  const onboardingAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(onboardingAxe.violations.map((v) => v.id)).toEqual([]);
  await page.getByLabel("Nombre del negocio").fill("Peluquería Prueba");
  await page.getByRole("radio", { name: "Peluquería / estética" }).check();
  await page.getByRole("button", { name: "Crear mi demo" }).click();
  await expect(
    page.getByRole("button", { name: "A la vez", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const log = page.getByRole("log", { name: "Conversación" });
  await expect(log).toContainText("Soy el asistente de Peluquería Prueba");
  await expect(
    page.getByRole("heading", { name: "Buenos días, equipo" }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".agent-counters")).toContainText(
    "Reservas sin coger el teléfono: 0",
  );
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  const replies = page.getByRole("group", { name: "Respuestas rápidas" });
  let taps = 0;
  const tap = async (name?: string) => {
    const button = name
      ? replies.getByRole("button", { name, exact: true })
      : replies.getByRole("button").first();
    await button.click();
    taps++;
  };
  await tap("Reservar cita");
  await expect(
    page
      .getByRole("group", { name: "Respuestas rápidas" })
      .getByRole("button")
      .first(),
  ).toContainText("Corte y peinado");
  await tap(); // servicio
  await tap(); // día
  await tap(); // hora
  await tap("Usar datos de prueba");
  await expect(page.getByRole("log", { name: "Conversación" })).toContainText(
    "Repasamos tu cita",
  );
  await tap("Sí, confirmar");
  const booked = Date.now();
  await expect(page.locator(".dual-business .just-in")).toContainText(
    "Hecha por el agente",
    { timeout: 2000 },
  );
  expect(Date.now() - booked).toBeLessThan(2000);
  expect(taps).toBeLessThanOrEqual(6);
  await expect(page.locator(".push")).toContainText(
    "Nueva reserva por WhatsApp",
  );
  await expect(page.locator(".agent-counters")).toContainText(
    "Reservas sin coger el teléfono: 1",
  );
  const coach = page.getByRole("dialog", {
    name: "Una reserva hecha por el agente",
  });
  await expect(coach).toContainText("Tú no has hecho nada");
  await coach.getByRole("button", { name: "Entendido" }).click();
  const cta = page.getByRole("complementary", {
    name: "¿Lo quieres así en tu negocio?",
  });
  await expect(cta).toBeVisible();
  await expect(
    cta.getByRole("link", { name: "Escríbenos por WhatsApp" }),
  ).toHaveAttribute("href", /wa\.me\/34665851521/);
  await expect(page.locator('[data-cta="demo-lo-quiero"]')).toHaveAttribute(
    "href",
    /wa\.me\/34665851521/,
  );
  await cta.getByRole("button", { name: "Seguir probando" }).click();
  await expect(cta).toHaveCount(0);
  await page.getByRole("button", { name: "Clientes", exact: true }).click();
  await expect(page.locator(".client-card .new-tag").first()).toBeVisible();
});

test("cada visitante tiene su propia demo", async ({ browser }) => {
  const first = await browser.newContext();
  const second = await browser.newContext();
  const a = first.request;
  const b = second.request;
  const config = await (await a.get("/api/config")).json();
  const days = await (
    await a.get(
      `/api/availability?serviceId=fisio&from=${config.meta.now.slice(0, 10)}&days=7`,
    )
  ).json();
  const slot = days.find((d: { slots: unknown[] }) => d.slots.length).slots[0];
  const created = await a.post("/api/bookings", {
    data: {
      ...slot,
      serviceId: "fisio",
      operationKey: `aislada-${Date.now()}`,
      client: {
        name: "Solo Visitante A",
        phone: "000321654",
        privacyConsent: true,
      },
    },
  });
  expect(created.status()).toBe(201);
  const seenByA = await (await a.get("/api/business")).json();
  const seenByB = await (await b.get("/api/business")).json();
  const names = (s: { clients: { name: string }[] }) =>
    s.clients.map((c) => c.name);
  expect(names(seenByA)).toContain("Solo Visitante A");
  expect(names(seenByB)).not.toContain("Solo Visitante A");
  // El reset de B no toca la demo de A.
  await b.post("/api/admin", {
    data: { action: "reset", confirmation: "RESTABLECER" },
  });
  expect(names(await (await a.get("/api/business")).json())).toContain(
    "Solo Visitante A",
  );
  await first.close();
  await second.close();
});

test("en móvil abre el chat a pantalla completa con la guía", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await page
    .getByRole("button", { name: "Prefiero ver un negocio de prueba" })
    .click();
  await expect(page.getByRole("log", { name: "Conversación" })).toBeVisible();
  await expect(page.getByRole("log", { name: "Conversación" })).toContainText(
    "Clínica Armonía",
  );
  await expect(page.getByText("Ponte en el lugar de tu cliente")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "A la vez", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("panel en móvil: barra inferior, agenda en lista y accesible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo?vista=negocio");
  await expect(
    page.getByRole("heading", { name: "Buenos días, equipo" }),
  ).toBeVisible({ timeout: 30000 });
  const tabs = page.getByRole("navigation", { name: "Secciones del panel" });
  await expect(tabs).toBeVisible();
  await expect(page.locator(".sidebar")).toBeHidden();
  for (const [tab, heading] of [
    ["Agenda", "Tu agenda"],
    ["Clientes", "Tus clientes"],
    ["Negocio", "Cómo va el negocio"],
    ["Ajustes", "Configuración"],
    ["Hoy", "Buenos días, equipo"],
  ]) {
    await tabs.getByRole("button", { name: tab }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      axe.violations.map((v) => ({
        id: v.id,
        n: v.nodes.map((x) => x.target),
      })),
      tab,
    ).toEqual([]);
  }
  await tabs.getByRole("button", { name: "Agenda" }).click();
  await expect(page.locator(".agenda-row").first()).toBeVisible();
  await expect(page.locator(".cal")).toHaveCount(0);
  await page.getByRole("button", { name: "Semana", exact: true }).click();
  await expect(page.locator(".agenda-list-head").first()).toBeVisible();
  await page.locator(".agenda-row").first().click();
  await expect(page.getByRole("dialog")).toContainText("Detalle de la cita");
});
