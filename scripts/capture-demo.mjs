import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const port = 3101;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: { ...process.env, DEMO_DB_PATH: "./data/screenshots.db" },
    windowsHide: true,
    stdio: "ignore",
  },
);
let browser;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null)
      throw new Error(
        "No se pudo iniciar el servidor de capturas. Comprueba que el puerto 3101 esté libre.",
      );
    try {
      const r = await fetch(origin);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {
      /* El servidor todavía está arrancando. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready)
    throw new Error(
      "El servidor de capturas no respondió. Ejecuta npm run build antes.",
    );
  // Cada contexto del navegador es una demo nueva (sesión propia con datos de ejemplo).
  await mkdir("docs/screenshots", { recursive: true });
  browser = await chromium.launch();
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  // Vista doble: reserva por WhatsApp y llegada al panel.
  await desktop.goto(`${origin}/demo`);
  // Pantalla inicial: nombre y tipo de negocio del visitante.
  await desktop
    .getByRole("heading", { name: "¿Cómo se llama tu negocio?" })
    .waitFor();
  await desktop.getByLabel("Nombre del negocio").fill("Fisioterapia Núria");
  await desktop.screenshot({ path: "docs/screenshots/demo-inicio.png" });
  await desktop.getByRole("button", { name: "Crear mi demo" }).click();
  await desktop.getByRole("heading", { name: "Hoy", exact: true }).waitFor();
  const replies = desktop.getByRole("group", { name: "Respuestas rápidas" });
  await replies.getByRole("button", { name: "Reservar cita" }).click();
  for (let i = 0; i < 3; i++) await replies.getByRole("button").first().click();
  await replies.getByRole("button", { name: "Usar datos de prueba" }).click();
  await replies.getByRole("button", { name: "Sí, confirmar" }).click();
  await desktop.locator(".coachmark").waitFor();
  await desktop.waitForTimeout(900);
  await desktop.screenshot({ path: "docs/screenshots/vista-doble.png" });
  await desktop.goto(`${origin}/demo?vista=negocio`);
  await desktop.getByRole("heading", { name: "Hoy", exact: true }).waitFor();
  await desktop.screenshot({ path: "docs/screenshots/hoy.png" });
  // Una captura por sección del panel.
  for (const [button, heading, file] of [
    ["Conversaciones", "Conversaciones", "conversaciones"],
    ["Agenda", "Agenda", "agenda"],
    ["Clientes", "Clientes", "clientes"],
    ["Informes", "Informes", "informes"],
  ]) {
    await desktop.getByRole("button", { name: button, exact: true }).click();
    await desktop.getByRole("heading", { name: heading, exact: true }).waitFor();
    await desktop.waitForTimeout(400);
    await desktop.screenshot({
      path: `docs/screenshots/${file}.png`,
      fullPage: file === "informes",
    });
  }
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await mobile.goto(`${origin}/demo`);
  await mobile
    .getByRole("button", { name: "Prefiero ver un negocio de prueba" })
    .click();
  const chat = mobile.getByRole("group", { name: "Respuestas rápidas" });
  await chat.getByRole("button", { name: "Reservar cita" }).waitFor();
  await mobile.screenshot({ path: "docs/screenshots/whatsapp-movil.png" });
  await chat.getByRole("button", { name: "Reservar cita" }).click();
  for (let i = 0; i < 3; i++) await chat.getByRole("button").first().click();
  await chat.getByRole("button", { name: "Usar datos de prueba" }).click();
  await chat.getByRole("button", { name: "Sí, confirmar" }).click();
  await mobile.locator(".sheet").waitFor();
  await mobile.waitForTimeout(600);
  await mobile.screenshot({ path: "docs/screenshots/reserva-movil.png" });
  await mobile.getByRole("button", { name: "Abrir el panel" }).click();
  await mobile.getByRole("heading", { name: "Hoy", exact: true }).waitFor();
  await mobile.waitForTimeout(600);
  await mobile.screenshot({ path: "docs/screenshots/hoy-movil.png" });
  console.log(
    "Capturas guardadas en docs/screenshots. Solo contienen datos ficticios.",
  );
} finally {
  if (browser) await browser.close();
  server.kill();
}
