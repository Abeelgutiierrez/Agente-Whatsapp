import { QUESTIONS, type Question } from "./diagnosis";

// Cálculo del panel /metricas a partir de los eventos de /diagnostico.
// Todo se cuenta por visitante único: si alguien repite un paso, cuenta una vez.
export type Event = {
  visitor: string;
  event: string;
  detail: Record<string, string | number> | null;
  campaign: string | null;
  source: string | null;
  at: number;
};

/** Pasos del embudo, en orden: qué evento indica que el visitante llegó. Son
 *  obligatorios para llegar al siguiente (al formulario solo se llega desde la
 *  historia, y al contacto desde el formulario). */
export const FUNNEL: {
  id: string;
  label: string;
  match: (e: string) => boolean;
}[] = [
  {
    id: "visita",
    label: "Entran en la página",
    match: () => true,
  },
  {
    id: "sector",
    label: "Eligen su tipo de negocio",
    match: (e) => e === "diagnostico:pregunta-2",
  },
  {
    id: "mensajes",
    label: "Responden cuántos WhatsApp reciben",
    match: (e) => e === "diagnostico:pregunta-3",
  },
  {
    id: "cerrado",
    label: "Responden cuántos llegan con el negocio cerrado",
    match: (e) => e === "diagnostico:pregunta-4",
  },
  {
    id: "ausencias",
    label: "Responden cuántos clientes les fallan",
    match: (e) => e === "diagnostico:pregunta-5",
  },
  {
    id: "diagnostico",
    label: "Ven su diagnóstico",
    match: (e) => e.startsWith("diagnostico:respondido"),
  },
  {
    id: "historia",
    label: "Empiezan la historia",
    match: (e) => e === "diagnostico:ver-solucion",
  },
  {
    id: "formulario",
    label: "Llegan al formulario",
    match: (e) => e === "diagnostico:formulario",
  },
  {
    id: "contacto",
    label: "Dejan su teléfono",
    match: (e) => e.startsWith("diagnostico:lead:"),
  },
];

export type FunnelStep = {
  id: string;
  label: string;
  visitors: number;
  /** % sobre las visitas. */
  ofVisits: number;
  /** % que se pierde respecto al paso anterior. */
  dropFromPrevious: number;
};
export type Breakdown = { label: string; count: number }[];
export type Dashboard = {
  visits: number;
  returning: number;
  diagnoses: number;
  forms: number;
  leads: number;
  whatsapp: number;
  /** Visitantes a los que les falló el envío del formulario. */
  leadErrors: number;
  conversion: number;
  funnel: FunnelStep[];
  /** El paso donde más gente se va (en %). */
  worstStep: FunnelStep | null;
  daily: { day: string; visits: number; leads: number }[];
  campaigns: {
    campaign: string;
    visits: number;
    diagnoses: number;
    leads: number;
    conversion: number;
  }[];
  sectors: Breakdown;
  answers: Record<Question, Breakdown>;
  averageLoss: number | null;
  callbacks: Breakdown;
  actions: Breakdown;
};

const pct = (part: number, total: number) =>
  total ? Math.round((part / total) * 1000) / 10 : 0;
const SECTOR_LABEL: Record<string, string> = {
  clinica: "Clínica",
  peluqueria: "Peluquería o estética",
  taller: "Taller",
  otro: "Otro negocio",
};
const CALLBACK_LABEL: Record<string, string> = {
  ahora: "Ahora mismo",
  mañana: "Por la mañana",
  tarde: "Por la tarde",
};
/** Día (AAAA-MM-DD) en hora de Madrid. */
export const madridDay = (ms: number) =>
  new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
/** Hora en punto («09:00») en hora de Madrid. */
export const madridHour = (ms: number) =>
  `${new Date(ms).toLocaleString("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Madrid",
  })}:00`;

export function buildDashboard(
  events: Event[],
  /** `hourly`: para un solo día, visitas por hora en vez de por día. */
  opts: { from: number; to: number; campaign?: string; hourly?: boolean },
): Dashboard {
  // Campaña de cada visitante: la primera que traiga (primer contacto).
  const firstCampaign = new Map<string, string>();
  for (const e of events)
    if (!firstCampaign.has(e.visitor))
      firstCampaign.set(e.visitor, e.campaign || "(sin campaña)");
  const list = opts.campaign
    ? events.filter((e) => firstCampaign.get(e.visitor) === opts.campaign)
    : events;

  const reached = FUNNEL.map(() => new Set<string>());
  const respondents = new Map<string, Record<string, string | number>>();
  const returning = new Set<string>();
  const whatsapp = new Set<string>();
  const callbacks = new Map<string, Set<string>>();
  const actions = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, v: string) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(v);
  };
  const ACTIONS: Record<string, string> = {
    "diagnostico:paso-4": "Ven la cita en la agenda (paso 4)",
    "diagnostico:fin": "Ven la historia entera",
    "diagnostico:tarjeta-medio": "Ven la tarjeta del paso 5",
    "diagnostico:lo-quiero:tarjeta-medio": "Pulsan «Sí, quiero información»",
    "diagnostico:lo-quiero:boton-fijo": "Pulsan «Lo quiero» (botón fijo)",
    "diagnostico:volver-a-ver": "Vuelven a ver la historia",
    "diagnostico:pruebalo": "Abren «Pruébalo tú»",
    "diagnostico:empezar-de-nuevo": "Empiezan el diagnóstico de nuevo",
    "diagnostico:lead-error": "Fallo al enviar el formulario",
  };
  for (const e of list) {
    FUNNEL.forEach(
      (step, i) => step.match(e.event) && reached[i].add(e.visitor),
    );
    if (e.event.startsWith("diagnostico:respondido") && e.detail)
      respondents.set(e.visitor, e.detail);
    if (e.event.startsWith("diagnostico:recuperado")) returning.add(e.visitor);
    if (
      e.event === "diagnostico:whatsapp" ||
      e.event === "diagnostico:formulario-whatsapp"
    )
      whatsapp.add(e.visitor);
    if (e.event.startsWith("diagnostico:lead:"))
      add(
        callbacks,
        CALLBACK_LABEL[e.event.slice(17)] || e.event.slice(17),
        e.visitor,
      );
    if (ACTIONS[e.event]) add(actions, ACTIONS[e.event], e.visitor);
  }
  // Quien llega a un paso ha pasado por los anteriores (aunque se pierda un
  // evento por el camino): el embudo nunca sube.
  for (let i = reached.length - 2; i >= 0; i--)
    for (const v of reached[i + 1]) reached[i].add(v);

  const visits = reached[0].size;
  const funnel: FunnelStep[] = FUNNEL.map((step, i) => ({
    id: step.id,
    label: step.label,
    visitors: reached[i].size,
    ofVisits: pct(reached[i].size, visits),
    dropFromPrevious:
      i === 0
        ? 0
        : pct(reached[i - 1].size - reached[i].size, reached[i - 1].size),
  }));
  const worstStep =
    visits > 0
      ? funnel
          .slice(1)
          .reduce((worst, s) =>
            s.dropFromPrevious > worst.dropFromPrevious ? s : worst,
          )
      : null;

  // Visitas y contactos por día (o por hora, si es un solo día), con los
  // tramos sin actividad a cero.
  const bucket = opts.hourly ? madridHour : madridDay;
  const days: string[] = [];
  if (opts.hourly)
    for (let h = 0; h < 24; h++) days.push(`${String(h).padStart(2, "0")}:00`);
  else {
    for (let t = opts.from; t <= opts.to; t += 86400000) {
      const d = madridDay(t);
      if (days.at(-1) !== d) days.push(d);
    }
    if (days.at(-1) !== madridDay(opts.to)) days.push(madridDay(opts.to));
  }
  const firstSeen = new Map<string, string>();
  const leadDay = new Map<string, string>();
  for (const e of list) {
    if (!firstSeen.has(e.visitor)) firstSeen.set(e.visitor, bucket(e.at));
    if (e.event.startsWith("diagnostico:lead:") && !leadDay.has(e.visitor))
      leadDay.set(e.visitor, bucket(e.at));
  }
  const count = (m: Map<string, string>, day: string) =>
    [...m.values()].filter((d) => d === day).length;
  const daily = days.map((day) => ({
    day,
    visits: count(firstSeen, day),
    leads: count(leadDay, day),
  }));

  // Campañas (sobre todos los eventos, sin el filtro de campaña).
  const byCampaign = new Map<string, Set<string>[]>();
  for (const e of events) {
    const c = firstCampaign.get(e.visitor)!;
    if (!byCampaign.has(c))
      byCampaign.set(c, [new Set(), new Set(), new Set()]);
    const [v, d, l] = byCampaign.get(c)!;
    v.add(e.visitor);
    if (e.event.startsWith("diagnostico:respondido")) d.add(e.visitor);
    if (e.event.startsWith("diagnostico:lead:")) l.add(e.visitor);
  }
  const campaigns = [...byCampaign.entries()]
    .map(([campaign, [v, d, l]]) => ({
      campaign,
      visits: v.size,
      diagnoses: d.size,
      leads: l.size,
      conversion: pct(l.size, v.size),
    }))
    .sort((a, b) => b.visits - a.visits || b.leads - a.leads);

  // Respuestas del diagnóstico.
  const tally = (key: string, labels: { id: string; label: string }[]) =>
    labels.map(({ id, label }) => ({
      label,
      count: [...respondents.values()].filter((d) => d[key] === id).length,
    }));
  const answers = {
    messages: tally("messages", QUESTIONS.messages.options),
    closed: tally("closed", QUESTIONS.closed.options),
    noShows: tally("noShows", QUESTIONS.noShows.options),
  };
  const sectors = tally(
    "sector",
    Object.entries(SECTOR_LABEL).map(([id, label]) => ({ id, label })),
  );
  const totals = [...respondents.values()]
    .map((d) => Number(d.total))
    .filter((n) => Number.isFinite(n));
  const averageLoss = totals.length
    ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length / 10) * 10
    : null;

  const toList = (m: Map<string, Set<string>>, order: string[]) =>
    order.map((label) => ({ label, count: m.get(label)?.size || 0 }));
  const diagnoses = funnel.find((s) => s.id === "diagnostico")!.visitors;
  const forms = funnel.find((s) => s.id === "formulario")!.visitors;
  const leads = funnel.find((s) => s.id === "contacto")!.visitors;
  return {
    visits,
    returning: returning.size,
    diagnoses,
    forms,
    leads,
    whatsapp: whatsapp.size,
    leadErrors: actions.get(ACTIONS["diagnostico:lead-error"])?.size || 0,
    conversion: pct(leads, visits),
    funnel,
    worstStep,
    daily,
    campaigns,
    sectors,
    answers,
    averageLoss,
    callbacks: toList(callbacks, Object.values(CALLBACK_LABEL)),
    actions: toList(actions, Object.values(ACTIONS)),
  };
}
