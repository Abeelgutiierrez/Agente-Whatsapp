import { describe, expect, it } from "vitest";
import { diagnose, diagnosisLine, money } from "@/domain/diagnosis";

describe("diagnóstico de /diagnostico", () => {
  it("estima de forma prudente lo que se pierde al mes", () => {
    // Peluquería: 15–30 WhatsApp/día, bastantes cerrado, 3–5 ausencias, 28 €.
    const d = diagnose(
      { messages: "15-30", closed: "bastantes", noShows: "3-5" },
      2800,
    );
    // 22 × 0,45 × 0,2 × 22 días × 28 € ≈ 1.220 € · 4 × 4 sem × 0,5 × 28 € = 224 €
    expect(d.lostMessages).toBe(1220);
    expect(d.lostNoShows).toBe(224);
    expect(d.total).toBe(1400); // redondeado a la baja a 50 €
    expect(d.hours).toBe(32); // 22 × 4 min × 22 días
    expect(diagnosisLine(d)).toBe(
      "WhatsApp al día: entre 15 y 30 · cerrado u ocupado: bastantes · ausencias a la semana: entre 3 y 5 · pérdida estimada: ~1.400 €/mes",
    );
  });
  it("con poco volumen y sin ausencias la cifra es pequeña", () => {
    const d = diagnose(
      { messages: "lt5", closed: "casi-ninguno", noShows: "0" },
      4200,
    );
    expect(d.lostNoShows).toBe(0);
    expect(d.total).toBe(50); // 3 × 0,1 × 0,2 × 22 × 42 € ≈ 55 €
  });
  it("una respuesta desconocida usa la primera opción", () => {
    const d = diagnose({ messages: "x", closed: "y", noShows: "z" }, 4200);
    expect(d.messagesPerDay).toBe(3);
  });
  it("formatea euros con punto de miles", () => {
    expect(money(1400)).toBe("1.400 €");
    expect(money(950)).toBe("950 €");
    expect(money(12500)).toBe("12.500 €");
  });
});
