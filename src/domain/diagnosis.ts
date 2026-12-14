import { MINUTES_PER_CALL } from "@/config/demo";

// Diagnóstico de la página /diagnostico: tres preguntas de dolor con rangos y
// una estimación PRUDENTE de lo que el negocio deja de ganar cada mes.
//
//   Mensajes perdidos = WhatsApp al día × parte que llega cerrado u ocupado
//                       × 20 % que se va a otro sitio × 22 días de apertura
//   Ausencias evitables = fallos a la semana × 4 semanas × 50 % que evita un recordatorio
//   Cada cita vale el precio del servicio habitual del sector.
export const LOST_RATE = 0.2;
export const NO_SHOW_SAVED = 0.5;
export const OPEN_DAYS = 22;
export const WEEKS = 4;

export type Option = { id: string; label: string; value: number };
export const QUESTIONS = {
  messages: {
    title: "¿Cuántos WhatsApp recibes al día para pedir o cambiar cita?",
    options: [
      { id: "lt5", label: "Menos de 5", value: 3 },
      { id: "5-15", label: "Entre 5 y 15", value: 10 },
      { id: "15-30", label: "Entre 15 y 30", value: 22 },
      { id: "gt30", label: "Más de 30", value: 35 },
    ],
  },
  closed: {
    title: "¿Cuántos te llegan cuando estás cerrado o atendiendo a alguien?",
    options: [
      { id: "casi-ninguno", label: "Casi ninguno", value: 0.1 },
      { id: "algunos", label: "Algunos", value: 0.25 },
      { id: "bastantes", label: "Bastantes", value: 0.45 },
      { id: "mayoria", label: "La mayoría", value: 0.65 },
    ],
  },
  noShows: {
    title: "¿Cuántos clientes te fallan a la semana sin avisar?",
    options: [
      { id: "0", label: "Ninguno", value: 0 },
      { id: "1-2", label: "1 o 2", value: 1.5 },
      { id: "3-5", label: "Entre 3 y 5", value: 4 },
      { id: "gt5", label: "Más de 5", value: 6 },
    ],
  },
} satisfies Record<string, { title: string; options: Option[] }>;
export type Question = keyof typeof QUESTIONS;
export type Answers = Record<Question, string>;

const pick = (q: Question, id: string) =>
  QUESTIONS[q].options.find((o) => o.id === id) ?? QUESTIONS[q].options[0];

export type Diagnosis = {
  messagesPerDay: number;
  closedShare: number;
  noShowsPerWeek: number;
  /** € al mes en citas que se van a otro sitio por no contestar a tiempo. */
  lostMessages: number;
  /** € al mes en ausencias que evitaría un recordatorio. */
  lostNoShows: number;
  /** Total redondeado a la baja a 50 € (prudente). */
  total: number;
  /** Horas al mes contestando WhatsApp. */
  hours: number;
  labels: Record<Question, string>;
};

/** `price` en céntimos: el del servicio habitual del sector. */
export function diagnose(answers: Answers, price: number): Diagnosis {
  const m = pick("messages", answers.messages);
  const c = pick("closed", answers.closed);
  const n = pick("noShows", answers.noShows);
  const euros = price / 100;
  const lostMessages = Math.round(
    m.value * c.value * LOST_RATE * OPEN_DAYS * euros,
  );
  const lostNoShows = Math.round(n.value * WEEKS * NO_SHOW_SAVED * euros);
  return {
    messagesPerDay: m.value,
    closedShare: c.value,
    noShowsPerWeek: n.value,
    lostMessages,
    lostNoShows,
    total: Math.floor((lostMessages + lostNoShows) / 50) * 50,
    hours: Math.round((m.value * MINUTES_PER_CALL * OPEN_DAYS) / 60),
    labels: { messages: m.label, closed: c.label, noShows: n.label },
  };
}

/** 1400 → «1.400 €». */
export const money = (value: number) =>
  `${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;

/** Resumen de una línea para el correo del contacto. */
export function diagnosisLine(d: Diagnosis) {
  return [
    `WhatsApp al día: ${d.labels.messages.toLowerCase()}`,
    `cerrado u ocupado: ${d.labels.closed.toLowerCase()}`,
    `ausencias a la semana: ${d.labels.noShows.toLowerCase()}`,
    `pérdida estimada: ~${money(d.total)}/mes`,
  ].join(" · ");
}
