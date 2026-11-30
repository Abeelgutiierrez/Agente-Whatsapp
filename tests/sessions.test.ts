import { afterEach, describe, expect, it } from "vitest";
import { LIMITS, Store } from "@/server/db";
import { availability } from "@/domain/availability";
import { createBooking, DomainError } from "@/domain/operations";
import { dayKey, nextDay } from "@/domain/time";
import type { State } from "@/domain/types";

const reference = new Date("2026-09-07T08:00:00Z");
const defaults = { ...LIMITS };
afterEach(() => Object.assign(LIMITS, defaults));

function book(store: Store, sid: string, name: string, offset = 1) {
  return store.mutate((s: State) => {
    const slot = availability(s, "fisio", nextDay(dayKey(s.meta.now), offset))
      .slots[0];
    return createBooking(s, {
      ...slot,
      serviceId: "fisio",
      operationKey: `sesion-${name}-${Math.random()}`,
      client: { name, phone: "000111222", privacyConsent: true },
    });
  }, sid);
}

describe("sandbox de la demo por visitante", () => {
  it("dos sesiones no ven las reservas de la otra", () => {
    const store = new Store(":memory:");
    store.reset(reference, "a");
    store.reset(reference, "b");
    const b = book(store, "a", "Solo en A");
    expect(store.read("a").bookings.some((x) => x.id === b.id)).toBe(true);
    expect(store.read("b").bookings.some((x) => x.id === b.id)).toBe(false);
    expect(store.read("b").clients.some((c) => c.name === "Solo en A")).toBe(
      false,
    );
  });
  it("el reset de una sesión no afecta a la otra", () => {
    const store = new Store(":memory:");
    const inA = book(store, "a", "Reserva A");
    const inB = book(store, "b", "Reserva B");
    store.reset(reference, "a");
    expect(store.read("a").bookings.some((x) => x.id === inA.id)).toBe(false);
    expect(store.read("b").bookings.some((x) => x.id === inB.id)).toBe(true);
  });
  it("crea la sesión desde el seed la primera vez", () => {
    const store = new Store(":memory:");
    const fresh = store.read("nueva");
    expect(fresh.bookings.length).toBeGreaterThan(0);
    expect(fresh.business.name).toBe("Clínica Armonía");
  });
  it("borra las sesiones sin actividad de más de 24 h", () => {
    const store = new Store(":memory:");
    store.read("vieja");
    store.read("reciente");
    store.db
      .prepare("UPDATE sessions SET updated_at = ? WHERE sid = 'vieja'")
      .run(Date.now() - 25 * 60 * 60 * 1000);
    expect(store.cleanup()).toBe(1);
    const sids = store.db.prepare("SELECT sid FROM sessions").all();
    expect(sids).toEqual([{ sid: "reciente" }]);
  });
  it("limita las reservas por sesión", () => {
    LIMITS.bookingsPerSession = 2;
    const store = new Store(":memory:");
    book(store, "a", "Uno", 1);
    book(store, "a", "Dos", 2);
    expect(() => book(store, "a", "Tres", 3)).toThrow(DomainError);
    expect(() => book(store, "b", "Otra sesión", 3)).not.toThrow();
  });
  it("limita las sesiones nuevas por IP y hora", () => {
    LIMITS.sessionsPerIpHour = 2;
    const store = new Store(":memory:");
    store.read("s1", "1.2.3.4");
    store.read("s2", "1.2.3.4");
    expect(() => store.read("s3", "1.2.3.4")).toThrow(/demasiadas demos/);
    expect(() => store.read("s4", "5.6.7.8")).not.toThrow();
    expect(() => store.read("s1", "1.2.3.4")).not.toThrow();
  });
  it("sanea y limita el texto libre", () => {
    const store = new Store(":memory:");
    const b = book(store, "a", "  Ana\u0007 <b>López</b>\n  ");
    const client = store.read("a").clients.find((c) => c.id === b.clientId);
    expect(client?.name).toBe("Ana bLópez/b");
    expect(() => book(store, "a", "x".repeat(61))).toThrow(/Máximo 60/);
  });
});

describe("demo personalizada", () => {
  it("cambia nombre, servicios, precios y roles según el sector", async () => {
    const { personalize } = await import("@/domain/operations");
    const store = new Store(":memory:");
    const before = store.read("p");
    expect(before.meta.onboarded).toBeUndefined();
    store.mutate(
      (s) =>
        personalize(s, { name: "  Talleres <b>Pepe</b> ", sector: "taller" }),
      "p",
    );
    const after = store.read("p");
    expect(after.business.name).toBe("Talleres bPepe/b");
    expect(after.meta).toMatchObject({ onboarded: true, sector: "taller" });
    expect(after.services.find((s) => s.id === "osteo")?.name).toBe("Pre-ITV");
    const pre = after.bookings.find((b) => b.serviceId === "osteo");
    expect(pre?.serviceName).toBe("Pre-ITV");
    expect(pre?.price).toBe(4500);
    expect(after.professionals.find((p) => p.id === "carlos")?.role).toBe(
      "Electrónica del automóvil",
    );
    // La agenda de ejemplo no se mueve: mismas citas, mismas horas.
    expect(after.bookings.map((b) => b.start)).toEqual(
      before.bookings.map((b) => b.start),
    );
  });
  it("el negocio de prueba conserva Clínica Armonía", async () => {
    const { personalize } = await import("@/domain/operations");
    const store = new Store(":memory:");
    store.mutate((s) => personalize(s, { sector: "clinica" }), "q");
    expect(store.read("q").business.name).toBe("Clínica Armonía");
    expect(store.read("q").meta.onboarded).toBe(true);
  });
});
