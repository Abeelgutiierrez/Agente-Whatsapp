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
    page.getByRole("button", { name: "Simultáneo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const log = page.getByRole("log", { name: "Conversación" });
  await expect(log).toContainText("Soy el asistente de Peluquería Prueba");
  await expect(
    page.getByRole("heading", { name: "Hoy", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  const agent = page.locator(".agent-today");
  await expect(agent).toContainText(
    "Hoy el agente ha atendido 4 conversaciones y ha reservado 2 citas",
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
  await expect(agent).toContainText(
    "Hoy el agente ha atendido 5 conversaciones y ha reservado 3 citas",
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
  ).toHaveAttribute("href", /wa\.me\/34640741808/);
  await expect(page.locator('[data-cta="demo-lo-quiero"]')).toHaveAttribute(
    "href",
    /wa\.me\/34640741808/,
  );
  await cta.getByRole("button", { name: "Seguir probando" }).click();
  await expect(cta).toHaveCount(0);
  await page.getByRole("button", { name: "Clientes", exact: true }).click();
  await expect(page.locator(".client-table tbody tr").first()).toContainText(
    "Nuevo",
  );
  // La conversación de la reserva aparece la primera, con su transcripción.
  await page
    .getByRole("button", { name: /^Conversaciones/ })
    .first()
    .click();
  await expect(page.locator(".inbox-item").first()).toContainText("Reservada");
  await expect(page.getByRole("log", { name: "Transcripción" })).toContainText(
    "Repasamos tu cita",
  );
});

test("Conversaciones: responder yo y marcar como resuelta", async ({
  page,
  request,
}) => {
  await request.post("/api/admin", {
    data: { action: "reset", confirmation: "RESTABLECER" },
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo?vista=negocio");
  await expect(
    page.getByRole("navigation", { name: "Navegación del negocio" }),
  ).toContainText("1");
  // Desde «Necesita tu atención» se abre la escalada.
  await page.getByRole("button", { name: "Responder", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Conversaciones", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".conv-summary")).toContainText(
    "Necesita a una persona",
  );
  await page.getByRole("button", { name: "Responder yo" }).click();
  await page.getByLabel("Tu respuesta").fill("Hola, te llamo en cinco minutos");
  await page.getByRole("button", { name: "Enviar respuesta" }).click();
  await expect(page.getByRole("log", { name: "Transcripción" })).toContainText(
    "te llamo en cinco minutos",
  );
  await expect(
    page.getByRole("button", { name: "Devolver al agente" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Marcar como resuelta" }).click();
  await expect(page.locator(".conv-summary")).toContainText("Resuelta");
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(
    axe.violations.map((v) => ({ id: v.id, n: v.nodes.map((x) => x.target) })),
  ).toEqual([]);
});

test("agenda: clic en un hueco crea y arrastrar mueve con confirmación", async ({
  page,
  request,
}) => {
  await request.post("/api/admin", {
    data: { action: "reset", confirmation: "RESTABLECER" },
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/demo?vista=negocio");
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  // Laura tiene la tarde libre: clic a las 16:00 en su columna.
  const body = page.locator(".cal-body");
  const box = (await body.boundingBox())!;
  const laura = page.locator(".cal-col").first();
  const col = (await laura.boundingBox())!;
  const hours = await page.locator(".cal-hours span").allInnerTexts();
  const first = Number(hours[0].slice(0, 2));
  const span = hours.length * 60;
  const y = (h: number, m = 0) =>
    box.y + ((h * 60 + m - first * 60) / span) * box.height + 2;
  await page.mouse.click(col.x + col.width / 2, y(16));
  const dialog = page.getByRole("dialog", { name: "Nueva cita" });
  await expect(dialog).toContainText("a las 16:00");
  await dialog.getByLabel("Nombre del cliente").fill("Hueco Prueba");
  await dialog.getByRole("textbox", { name: "Teléfono" }).fill("600000123");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Guardar cita" }).click();
  await expect(page.getByText("Cita guardada en la agenda.")).toBeVisible();
  const event = page.getByRole("button", {
    name: /Abrir cita de Hueco Prueba a las 16:00/,
  });
  await expect(event).toBeVisible();
  // Arrastrar 1 h 15 min hacia abajo → 17:15, con confirmación.
  const e = (await event.boundingBox())!;
  await page.mouse.move(e.x + 20, e.y + 8);
  await page.mouse.down();
  await page.mouse.move(e.x + 20, e.y + 30, { steps: 4 });
  await page.mouse.move(e.x + 20, e.y + 8 + (y(17, 15) - y(16)), { steps: 6 });
  await page.mouse.up();
  const confirm = page.getByRole("dialog", { name: "¿Mover esta cita?" });
  await expect(confirm).toContainText("17:15 con Laura");
  await confirm.getByRole("button", { name: "Sí, mover" }).click();
  await expect(
    page.getByRole("button", {
      name: /Abrir cita de Hueco Prueba a las 17:15/,
    }),
  ).toBeVisible();
  // Conflicto: mover encima de otra cita devuelve el error y no cambia nada.
  const state = await (await request.get("/api/business")).json();
  const mine = state.bookings.find(
    (b: { start: string; status: string }) =>
      b.start.includes("T16:15") || b.start.includes("T17:15"),
  );
  const busy = state.bookings.find(
    (b: {
      professionalId: string;
      status: string;
      start: string;
      id: string;
    }) =>
      b.professionalId === "laura" &&
      b.status === "confirmada" &&
      b.id !== mine.id &&
      b.start.slice(0, 10) === state.meta.now.slice(0, 10),
  );
  const r = await request.post("/api/admin", {
    data: {
      action: "change",
      data: { id: mine.id, version: mine.version, start: busy.start },
    },
  });
  expect(r.status()).toBe(409);
  await expect(page.locator(".cal-legend")).toContainText(
    "Reservada por el agente",
  );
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
  await expect(
    page.getByText("Pide cita como lo haría tu cliente"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Simultáneo", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("panel en móvil: barra inferior, agenda en lista y accesible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo?vista=negocio");
  await expect(
    page.getByRole("heading", { name: "Hoy", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  const tabs = page.getByRole("navigation", { name: "Secciones del panel" });
  await expect(tabs).toBeVisible();
  await expect(page.locator(".sidebar")).toBeHidden();
  for (const [tab, heading] of [
    ["Agenda", "Agenda"],
    ["Chats", "Conversaciones"],
    ["Clientes", "Clientes"],
    ["Informes", "Informes"],
    ["Ajustes", "Configuración"],
    ["Hoy", "Hoy"],
  ]) {
    if (tab === "Ajustes")
      await page.getByRole("button", { name: "Ajustes", exact: true }).click();
    else await tabs.getByRole("button", { name: tab }).click();
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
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
  await expect(page.getByRole("button", { name: "Nueva cita" })).toBeVisible();
  await tabs.getByRole("button", { name: "Agenda" }).click();
  await expect(page.locator(".agenda-hour").first()).toBeVisible();
  await expect(page.locator(".cal")).toHaveCount(0);
  await page.locator(".agenda-row").first().click();
  await expect(page.getByRole("dialog")).toContainText("Detalle de la cita");
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  // Conversaciones en móvil: lista y detalle apilado con botón atrás.
  await tabs.getByRole("button", { name: "Chats" }).click();
  await page.locator(".inbox-item").first().click();
  await expect(page.getByRole("log", { name: "Transcripción" })).toBeVisible();
  await page
    .getByRole("button", { name: "Conversaciones", exact: true })
    .click();
  await expect(page.locator(".inbox-item").first()).toBeVisible();
  // Ficha de cliente a pantalla completa.
  await tabs.getByRole("button", { name: "Clientes" }).click();
  await page.locator(".client-name-button").first().click();
  await expect(page.locator(".drawer")).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("escritorio: cada vista cabe en la pantalla y la agenda filtra sin desplegables", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo?vista=negocio");
  await expect(
    page.getByRole("heading", { name: "Hoy", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  const nav = page.locator(".sidebar");
  for (const name of [
    "Hoy",
    "Agenda",
    "Conversaciones",
    "Clientes",
    "Informes",
    "Configuración",
  ]) {
    await nav.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("html"), name).toHaveJSProperty(
      "scrollHeight",
      900,
    );
  }
  await nav.getByRole("button", { name: "Agenda", exact: true }).click();
  const filters = page.getByRole("group", { name: "Filtros de la agenda" });
  await filters.getByRole("button", { name: "Laura" }).click();
  await filters.getByLabel("Estado").selectOption("confirmada");
  const clear = filters.getByRole("button", { name: "Borrar filtros (2)" });
  await expect(clear).toBeVisible();
  await expect(page.locator(".cal-col-head")).toHaveCount(1);
  await clear.click();
  await expect(clear).toHaveCount(0);
  await expect(page.locator(".cal-col-head")).toHaveCount(3);
});

test("agenda vacía: primera reserva por el chat, cargar ejemplo y volver a vaciar", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo");
  await page.getByLabel("Nombre del negocio").fill("Taller Cero");
  await page.getByRole("radio", { name: "Taller" }).check();
  await page.getByRole("radio", { name: /Con la agenda vacía/ }).check();
  await page.getByRole("button", { name: "Crear mi demo" }).click();
  await page.getByRole("button", { name: "Solo negocio", exact: true }).click();
  const empty = page.getByRole("region", { name: "Agenda vacía" });
  await expect(empty).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".agent-today")).toContainText(
    "El agente está activo",
  );
  // Todas las vistas aguantan sin datos.
  const nav = page.locator(".sidebar");
  for (const name of ["Agenda", "Conversaciones", "Clientes", "Informes"]) {
    await nav.getByRole("button", { name, exact: true }).click();
    await expect(empty).toBeVisible();
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      axe.violations.map((v) => v.id),
      name,
    ).toEqual([]);
  }
  await nav.getByRole("button", { name: "Hoy", exact: true }).click();
  // Primera reserva por WhatsApp desde la vista doble.
  await empty.getByRole("button", { name: "Probar el chat" }).click();
  await expect(
    page.getByRole("button", { name: "Simultáneo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const replies = page.getByRole("group", { name: "Respuestas rápidas" });
  await replies.getByRole("button", { name: "Reservar cita" }).click();
  await expect(replies.getByRole("button").first()).toContainText(
    /aceite|Pre-ITV|neumáticos|Diagnosis/,
  );
  for (let i = 0; i < 3; i++) await replies.getByRole("button").first().click();
  await replies.getByRole("button", { name: "Usar datos de prueba" }).click();
  await replies.getByRole("button", { name: "Sí, confirmar" }).click();
  await expect(page.locator(".dual-business .agent-today")).toContainText(
    "ha atendido 1 conversación y ha reservado 1 cita",
    { timeout: 10000 },
  );
  await expect(page.locator(".dual-business .empty-start")).toHaveCount(0);
  // Cargar los datos de ejemplo y volver a vaciar desde Configuración.
  await page.getByRole("button", { name: "Solo negocio", exact: true }).click();
  await nav.getByRole("button", { name: "Configuración", exact: true }).click();
  await page.getByRole("button", { name: "Cargar datos de ejemplo" }).click();
  await expect(page.getByText("Datos de ejemplo cargados.")).toBeVisible();
  await expect(page.locator(".sidebar .brand strong")).toHaveText(
    "Taller Cero",
  );
  await page.getByRole("button", { name: "Vaciar agenda" }).click();
  await page.getByRole("button", { name: "Sí, vaciar" }).click();
  await expect(page.getByText(/^Agenda vacía\./)).toBeVisible();
  await nav.getByRole("button", { name: "Hoy", exact: true }).click();
  await expect(empty).toBeVisible();
  await expect(page.locator(".push")).toHaveCount(0);
  expect(errors).toEqual([]);
});
