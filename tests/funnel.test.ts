import { describe, expect, it } from "vitest";
import { buildDashboard, type Event } from "@/domain/funnel";
import { Metrics } from "@/server/metrics";

const T0 = Date.parse("2026-12-10T10:00:00Z");
let n = 0;
const ev = (
  visitor: string,
  event: string,
  extra: Partial<Event> = {},
): Event => ({
  visitor,
  event: `diagnostico:${event}`,
  detail: null,
  campaign: null,
  source: null,
  at: T0 + n++ * 1000,
  ...extra,
});
const QUIZ = ["pregunta-2", "pregunta-3", "pregunta-4", "pregunta-5"];

describe("panel de métricas del diagnóstico", () => {
  // a: lo hace todo y deja el teléfono · b: se va en la pregunta 3
  // c: ve el diagnóstico y se va · d: entra y se va · e: llega al formulario
  const answers = {
    sector: "peluqueria",
    messages: "15-30",
    closed: "bastantes",
    noShows: "3-5",
    total: 1400,
  };
  const events: Event[] = [
    ev("a", "entrada", { campaign: "reel-noche" }),
    ...QUIZ.map((q) => ev("a", q)),
    ev("a", "respondido:peluqueria", { detail: answers }),
    ev("a", "ver-solucion"),
    ev("a", "paso-4"),
    ev("a", "tarjeta-medio"),
    ev("a", "lo-quiero:tarjeta-medio"),
    ev("a", "formulario"),
    ev("a", "lead:ahora"),
    ev("b", "entrada", { campaign: "reel-noche" }),
    ev("b", "pregunta-2"),
    ev("c", "entrada"),
    ...QUIZ.map((q) => ev("c", q)),
    ev("c", "respondido:clinica", {
      detail: { ...answers, sector: "clinica", total: 600 },
    }),
    ev("d", "entrada", { campaign: "reel-tiempo" }),
    ev("e", "recuperado:story"),
    ev("e", "formulario"),
    ev("e", "whatsapp"),
  ];
  const d = buildDashboard(events, { from: T0 - 86400000, to: T0 + 60000 });

  it("cuenta visitantes únicos en cada paso del embudo", () => {
    const by = Object.fromEntries(d.funnel.map((s) => [s.id, s.visitors]));
    expect(by).toEqual({
      visita: 5,
      sector: 4, // a, b, c y e (que llegó al formulario: pasó por todo)
      mensajes: 3,
      cerrado: 3,
      ausencias: 3,
      diagnostico: 3,
      historia: 2,
      formulario: 2,
      contacto: 1,
    });
    expect(d.visits).toBe(5);
    expect(d.leads).toBe(1);
    expect(d.conversion).toBe(20);
    expect(d.returning).toBe(1);
    expect(d.whatsapp).toBe(1);
  });
  it("señala el paso donde más gente se va", () => {
    expect(d.worstStep?.id).toBe("contacto");
    expect(d.worstStep?.dropFromPrevious).toBe(50);
  });
  it("reparte por campaña y filtra por campaña", () => {
    expect(d.campaigns.map((c) => [c.campaign, c.visits, c.leads])).toEqual([
      ["reel-noche", 2, 1],
      ["(sin campaña)", 2, 0],
      ["reel-tiempo", 1, 0],
    ]);
    expect(d.campaigns[0].conversion).toBe(50);
    const noche = buildDashboard(events, {
      from: T0 - 86400000,
      to: T0 + 60000,
      campaign: "reel-noche",
    });
    expect(noche.visits).toBe(2);
    expect(noche.leads).toBe(1);
  });
  it("resume las respuestas y la pérdida media estimada", () => {
    expect(
      d.sectors.find((s) => s.label === "Peluquería o estética")?.count,
    ).toBe(1);
    expect(
      d.answers.messages.find((s) => s.label === "Entre 15 y 30")?.count,
    ).toBe(2);
    expect(d.averageLoss).toBe(1000);
    expect(d.callbacks[0]).toEqual({ label: "Ahora mismo", count: 1 });
    expect(
      d.actions.find((a) => a.label === "Pulsan «Sí, quiero información»")
        ?.count,
    ).toBe(1);
  });
  it("visitas por día con los días vacíos a cero", () => {
    expect(d.daily).toHaveLength(2);
    expect(d.daily.at(-1)).toEqual({ day: "2026-12-10", visits: 5, leads: 1 });
  });
});

describe("versión 2 (/diagnostico-v2)", () => {
  const v2 = (visitor: string, event: string, extra: Partial<Event> = {}) =>
    ev(visitor, event, extra).event.replace("diagnostico:", "diagnostico-v2:");
  const e2 = (visitor: string, event: string, extra: Partial<Event> = {}) => ({
    ...ev(visitor, event, extra),
    event: v2(visitor, event, extra),
  });
  const events: Event[] = [
    // x: crea la demo, ve la historia, responde y deja el teléfono
    e2("x", "entrada"),
    e2("x", "inicio:taller", { detail: { sector: "taller" } }),
    e2("x", "paso-4"),
    e2("x", "pregunta-1"),
    e2("x", "respondido:taller", {
      detail: {
        sector: "taller",
        messages: "15-30",
        closed: "algunos",
        noShows: "1-2",
        total: 900,
      },
    }),
    e2("x", "formulario"),
    e2("x", "lead:ahora"),
    // y: «Prefiero que me llaméis» desde la entrada, sin demo
    e2("y", "entrada"),
    e2("y", "lo-quiero:entrada"),
    e2("y", "formulario"),
    // z: entra y se va · w: un visitante de la v1 que no cuenta aquí
    e2("z", "entrada"),
    ev("w", "entrada"),
  ];
  const d = buildDashboard(events, {
    from: T0 - 86400000,
    to: T0 + 60000,
    version: "v2",
  });
  it("cuenta su propio embudo sin mezclar la v1", () => {
    expect(Object.fromEntries(d.funnel.map((s) => [s.id, s.visitors]))).toEqual(
      {
        visita: 3,
        demo: 1,
        agenda: 1,
        preguntas: 1,
        resultado: 1,
        // y llega al formulario sin la demo: no se le cuenta como «agenda»
        formulario: 2,
        contacto: 1,
      },
    );
    expect(d.keyLabel).toBe("Crean su demo");
    expect(d.diagnoses).toBe(1);
    expect(d.sectors.find((s) => s.label === "Taller")?.count).toBe(1);
    expect(
      d.answers.messages.find((a) => a.label === "Entre 15 y 30")?.count,
    ).toBe(1);
    expect(d.averageLoss).toBe(900);
    expect(
      d.actions.find((a) => a.label === "Pulsan «Prefiero que me llaméis»")
        ?.count,
    ).toBe(1);
  });
  it("la v1 no ve los eventos de la v2", () => {
    const v1 = buildDashboard(events, { from: T0 - 86400000, to: T0 + 60000 });
    expect(v1.visits).toBe(1);
  });
});

describe("un día concreto, por horas", () => {
  it("reparte las visitas por hora de Madrid", () => {
    // 10:00 UTC = 11:00 en Madrid (invierno)
    const day = [
      ev("h1", "entrada"),
      ev("h2", "entrada", { at: Date.parse("2026-12-10T18:30:00Z") }),
      ev("h2", "lead:tarde", { at: Date.parse("2026-12-10T18:35:00Z") }),
    ];
    const d = buildDashboard(day, {
      from: Date.parse("2026-12-09T23:00:00Z"),
      to: Date.parse("2026-12-10T22:59:59Z"),
      hourly: true,
    });
    expect(d.daily).toHaveLength(24);
    expect(d.daily[11]).toEqual({ day: "11:00", visits: 1, leads: 0 });
    expect(d.daily[19]).toEqual({ day: "19:00", visits: 1, leads: 1 });
    expect(d.daily.reduce((a, b) => a + b.visits, 0)).toBe(2);
  });
});

describe("almacén de métricas", () => {
  it("guarda y lee eventos con su detalle", () => {
    const m = new Metrics(":memory:");
    m.record(
      { visitor: "v1", event: "diagnostico:entrada", campaign: "x" },
      1000,
    );
    m.record(
      {
        visitor: "v1",
        event: "diagnostico:respondido:taller",
        detail: { total: 50 },
      },
      2000,
    );
    expect(m.since(1500).slice(0, 1)).toEqual([
      {
        visitor: "v1",
        event: "diagnostico:respondido:taller",
        detail: { total: 50 },
        campaign: null,
        source: null,
        at: 2000,
      },
    ]);
    m.close();
  });
});
