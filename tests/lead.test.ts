import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/lead/route";

const valid = {
  name: "Marta Prueba",
  business: "Clínica Prueba",
  type: "Clínica",
  phone: "600 000 000",
  message: "Hola",
  privacy: true,
  origin: "oferta",
};
let ip = 0;
const send = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/lead", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.0.0.${++ip}`,
      },
      body: JSON.stringify(body),
    }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/lead", () => {
  it("sin correo ni webhook responde 503 con un mensaje amable", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await send(valid);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/WhatsApp/);
  });
  it("envía el contacto por correo con Resend a anax.ai.tech@gmail.com", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.stubEnv("LEAD_EMAIL_TO", "");
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("RESEND_FROM", "ANAX <hola@example.test>");
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send({ ...valid, message: 'Pilates & "yoga"' });
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer re_prueba",
    );
    const mail = JSON.parse(String(init.body));
    expect(mail.to).toEqual(["anax.ai.tech@gmail.com"]);
    expect(mail.from).toBe("ANAX · Web <hola@example.test>");
    expect(mail.subject).toBe("Nuevo contacto: Clínica Prueba (Clínica)");
    expect(mail.html).toContain("Marta Prueba");
    expect(mail.html).toContain("https://wa.me/34600000000");
    expect(mail.html).toContain("Pilates &amp; &quot;yoga&quot;");
    expect(mail.text).toContain('Mensaje: Pilates & "yoga"');
  });
  it("si pide que le llamemos ya, el asunto dice LLAMAR AHORA", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("RESEND_FROM", "hola@example.test");
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send({
      ...valid,
      origin: "demo-interactiva",
      callback: "ahora",
    });
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const mail = JSON.parse(String(init.body));
    expect(mail.subject).toBe(
      "LLAMAR AHORA: Clínica Prueba (Clínica) · 600 000 000",
    );
    expect(mail.text).toContain("Llamar: Ahora mismo");
  });
  it("con solo la clave de Resend usa su remitente de pruebas", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.stubEnv("LEAD_EMAIL_TO", "");
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("RESEND_FROM", "");
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send(valid);
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const mail = JSON.parse(String(init.body));
    expect(mail.from).toBe("ANAX · Web <onboarding@resend.dev>");
    expect(mail.to).toEqual(["anax.ai.tech@gmail.com"]);
  });
  it("si Resend falla, avisa y ofrece WhatsApp", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("RESEND_FROM", "hola@example.test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("bad", { status: 422 })),
    );
    const res = await send(valid);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/WhatsApp/);
  });
  it("reenvía el contacto al webhook con su origen", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("LEAD_WEBHOOK_URL", "https://hooks.example.test/lead");
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send(valid);
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://hooks.example.test/lead");
    const payload = JSON.parse(String(init.body));
    expect(payload).toMatchObject({
      name: "Marta Prueba",
      business: "Clínica Prueba",
      origin: "oferta",
      privacyAccepted: true,
    });
    expect(payload.website).toBeUndefined();
  });
  it("valida los campos obligatorios y la privacidad", async () => {
    const res = await send({ ...valid, phone: "12", privacy: false });
    expect(res.status).toBe(400);
  });
  it("ignora en silencio a los bots que rellenan el honeypot", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "https://hooks.example.test/lead");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await send({ ...valid, website: "http://spam" });
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("limita los envíos repetidos desde la misma IP", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "https://hooks.example.test/lead");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("ok")),
    );
    const fixed = () =>
      POST(
        new NextRequest("http://localhost/api/lead", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "9.9.9.9",
          },
          body: JSON.stringify(valid),
        }),
      );
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await fixed()).status);
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
