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
  it("sin LEAD_WEBHOOK_URL responde 503 con un mensaje amable", async () => {
    vi.stubEnv("LEAD_WEBHOOK_URL", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await send(valid);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/WhatsApp/);
  });
  it("reenvía el contacto al webhook con su origen", async () => {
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
