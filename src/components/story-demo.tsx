"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Check,
  Loader2,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { SECTOR_PRESETS } from "@/domain/sectors";
import {
  QUESTIONS,
  diagnose,
  diagnosisLine,
  money,
  type Answers,
  type Diagnosis,
  type Question,
} from "@/domain/diagnosis";
import type { Sector } from "@/domain/types";
import { LAUNCH_SLOTS, LEGAL_LINKS, whatsappUrl } from "@/config/site";
import { api } from "@/lib/http";
import { trackEvent } from "@/lib/track";
import { AnaxLogo } from "./brand";
import { sectorIcons } from "./sector-icon";
import { WhatsAppIcon } from "./whatsapp-icon";

const SECTOR_ORDER: Sector[] = ["clinica", "peluqueria", "taller", "otro"];
const SHORT_LABEL: Record<Sector, string> = {
  clinica: "Clínica",
  peluqueria: "Peluquería o estética",
  taller: "Taller",
  otro: "Otro negocio",
};

type Stage = "start" | "quiz" | "diagnosis" | "story" | "end";
/** Datos del formulario final (se guardan con el progreso). */
type LeadForm = {
  person: string;
  phone: string;
  callback: Callback;
  privacy: boolean;
  sent: boolean;
};
const EMPTY_FORM: LeadForm = {
  person: "",
  phone: "",
  callback: "ahora",
  privacy: false,
  sent: false,
};
/** Progreso guardado en el navegador: si recarga, sigue donde estaba. */
const STORAGE_KEYS = {
  v1: "anax-diagnostico-v1",
  v2: "anax-diagnostico-v2",
} as const;
/**
 * v1 (/diagnostico): preguntas de dolor, diagnóstico y la historia entera.
 * v2 (/diagnostico-v2): continúa el reel tal cual: «Pruébalo con el nombre de tu
 * negocio» → demo más corta → tres preguntas con su nombre → resultado y
 * formulario en la misma pantalla.
 */
export type Variant = keyof typeof STORAGE_KEYS;
const STORAGE_DAYS = 7;
type Saved = {
  savedAt: number;
  stage: Stage;
  quizIndex: number;
  answers: Partial<Answers>;
  name: string;
  sector: Sector;
  step: number;
  reached: number;
  midCard: "hidden" | "shown" | "closed";
  form: LeadForm;
};
function readSaved(variant: Variant): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[variant]);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    if (Date.now() - saved.savedAt > STORAGE_DAYS * 86400000) return null;
    return saved;
  } catch {
    return null;
  }
}
function writeSaved(variant: Variant, saved: Saved | null) {
  const key = STORAGE_KEYS[variant];
  try {
    if (saved) window.localStorage.setItem(key, JSON.stringify(saved));
    else window.localStorage.removeItem(key);
  } catch {
    // Navegación privada o almacenamiento bloqueado: sin guardar, nada más.
  }
}
type Callback = "ahora" | "mañana" | "tarde";

// Duración de cada paso de la historia (ms). El 4 es el momento clave: más largo.
const DURATIONS = [6500, 7000, 7000, 8500, 7000, 7500, 8000, 7500];
/** Escenas que ve cada versión, en orden (índices de SCENES). La v2 es más
 *  corta y repite las ideas del reel: contesta de noche, reserva, te avisa y
 *  en tu panel ves el dinero. */
const ORDERS: Record<Variant, number[]> = {
  v1: [0, 1, 2, 3, 4, 5, 6, 7],
  v2: [0, 1, 2, 3, 5, 6],
};
/** Paso tras el que aparece la tarjeta de en medio (la cita en la agenda). */
const MID_CARD_AFTER = 3;

export function StoryDemo({
  initialSector,
  variant = "v1",
}: {
  initialSector?: Sector;
  variant?: Variant;
}) {
  const tag = variant === "v2" ? "diagnostico-v2" : "diagnostico";
  const order = ORDERS[variant];
  const STEPS = order.length;
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState<Stage>(
    variant === "v2" ? "start" : "quiz",
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const [form, setForm] = useState<LeadForm>(EMPTY_FORM);
  const [name, setName] = useState("");
  const [sector, setSector] = useState<Sector>(initialSector || "clinica");
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [midCard, setMidCard] = useState<"hidden" | "shown" | "closed">(
    "hidden",
  );
  const business = name.trim() || SECTOR_PRESETS[sector].example;
  const complete =
    answers.messages && answers.closed && answers.noShows
      ? (answers as Answers)
      : null;
  const diag = complete
    ? diagnose(complete, SECTOR_PRESETS[sector].services.fisio.price)
    : null;

  // Al abrir: recupera el progreso guardado (si lo hay) antes de pintar nada.
  useEffect(() => {
    const saved = readSaved(variant);
    if (saved) {
      setStage(saved.stage);
      setQuizIndex(saved.quizIndex);
      setAnswers(saved.answers);
      setName(saved.name);
      setSector(saved.sector);
      setStep(saved.step);
      setReached(saved.reached);
      setMidCard(saved.midCard);
      setForm({ ...EMPTY_FORM, ...saved.form });
      trackEvent(`${tag}:recuperado:${saved.stage}`);
    } else trackEvent(`${tag}:entrada`);
    setReady(true);
  }, [tag, variant]);
  // Y lo guarda en cada cambio.
  useEffect(() => {
    if (!ready) return;
    writeSaved(variant, {
      savedAt: Date.now(),
      stage,
      quizIndex,
      answers,
      name,
      sector,
      step,
      reached,
      midCard,
      form,
    });
  }, [
    variant,
    ready,
    stage,
    quizIndex,
    answers,
    name,
    sector,
    step,
    reached,
    midCard,
    form,
  ]);
  function restart() {
    trackEvent(`${tag}:empezar-de-nuevo`);
    writeSaved(variant, null);
    setStage(variant === "v2" ? "start" : "quiz");
    setQuizIndex(0);
    setAnswers({});
    setName("");
    setStep(0);
    setReached(0);
    setMidCard("hidden");
    setForm(EMPTY_FORM);
    window.scrollTo({ top: 0 });
  }

  function prepare() {
    // La demo completa («Pruébalo tú») se prepara mientras ve la historia.
    api("admin", {
      action: "personalize",
      data: { name: name.trim(), sector },
    }).catch(() => {});
  }
  // v2: al acabar la historia vienen las preguntas (si aún no las ha hecho).
  const toQuestions = variant === "v2" && !complete;
  const goStep = useCallback(
    (n: number) => {
      if (n >= STEPS) {
        trackEvent(`${tag}:fin`);
        if (toQuestions) {
          setQuizIndex(0);
          trackEvent(`${tag}:pregunta-1`);
          setStage("quiz");
        } else setStage("end");
        window.scrollTo({ top: 0 });
        return;
      }
      const next = Math.max(0, n);
      setStep(next);
      setReached((r) => Math.max(r, next));
      trackEvent(`${tag}:paso-${next + 1}`);
    },
    [tag, STEPS, toQuestions],
  );
  // La tarjeta de en medio sale justo después del momento clave (la cita en la
  // agenda) y se va sola al pasar al siguiente paso: no estorba al resto.
  useEffect(() => {
    if (stage !== "story") return;
    if (step === MID_CARD_AFTER + 1 && midCard === "hidden") {
      setMidCard("shown");
      trackEvent(`${tag}:tarjeta-medio`);
    } else if (step > MID_CARD_AFTER + 1 && midCard === "shown")
      setMidCard("closed");
  }, [stage, step, midCard, tag]);
  function wantIt(from: string) {
    trackEvent(`${tag}:lo-quiero:${from}`);
    setStage("end");
  }

  if (!ready) return <div className="sd" aria-busy="true" />;
  if (stage === "start")
    return (
      <StartV2
        name={name}
        onName={setName}
        sector={sector}
        onSector={setSector}
        onStart={() => {
          prepare();
          trackEvent(`${tag}:inicio:${sector}`, { sector });
          setStep(0);
          setReached(0);
          setStage("story");
          window.scrollTo({ top: 0 });
        }}
        onCall={() => wantIt("entrada")}
      />
    );
  if (stage === "quiz" && variant === "v2")
    return (
      <QuizV2
        business={business}
        index={quizIndex}
        onIndex={(n) => {
          setQuizIndex(n);
          trackEvent(`${tag}:pregunta-${n + 1}`);
          window.scrollTo({ top: 0 });
        }}
        answers={answers}
        onAnswer={(q, id) => setAnswers((a) => ({ ...a, [q]: id }))}
        onDone={(final) => {
          const result = diagnose(
            final,
            SECTOR_PRESETS[sector].services.fisio.price,
          );
          trackEvent(`${tag}:respondido:${sector}`, {
            sector,
            ...final,
            total: result.total,
          });
          setStage("end");
          window.scrollTo({ top: 0 });
        }}
        onCall={() => wantIt("preguntas")}
      />
    );
  if (stage === "quiz" || (stage === "diagnosis" && !diag))
    return (
      <Quiz
        index={quizIndex}
        onIndex={setQuizIndex}
        sector={sector}
        onSector={setSector}
        answers={answers}
        onAnswer={(q, id) => setAnswers((a) => ({ ...a, [q]: id }))}
        name={name}
        onName={setName}
        onDone={() => {
          prepare();
          // Respuestas (rangos) y estimación, para el panel de métricas.
          const result = complete
            ? diagnose(complete, SECTOR_PRESETS[sector].services.fisio.price)
            : null;
          trackEvent(`diagnostico:respondido:${sector}`, {
            sector,
            messages: answers.messages || "",
            closed: answers.closed || "",
            noShows: answers.noShows || "",
            total: result?.total ?? 0,
          });
          setStage("diagnosis");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  if (stage === "diagnosis" && diag)
    return (
      <DiagnosisScreen
        business={business}
        sector={sector}
        diag={diag}
        onNext={() => {
          trackEvent("diagnostico:ver-solucion");
          setStep(0);
          setReached(0);
          setStage("story");
          window.scrollTo({ top: 0 });
        }}
      />
    );

  if (stage === "story")
    return (
      <Story
        step={step}
        order={order}
        variant={variant}
        business={business}
        sector={sector}
        diag={diag}
        onStep={goStep}
        onWant={() => wantIt("boton-fijo")}
        midCard={
          midCard === "shown" ? (
            <aside
              className="sd-midcard"
              aria-label="¿Lo quieres en tu negocio?"
            >
              <button
                className="sd-midcard-close"
                aria-label="Cerrar y seguir viendo"
                onClick={(e) => {
                  e.stopPropagation();
                  setMidCard("closed");
                }}
              >
                <X size={18} aria-hidden />
              </button>
              <strong>¿Te imaginas esto en {business}?</strong>
              <p>Te lo dejamos funcionando en una semana.</p>
              <button
                className="sd-primary sd-small"
                onClick={(e) => {
                  e.stopPropagation();
                  wantIt("tarjeta-medio");
                }}
              >
                Sí, quiero información
              </button>
            </aside>
          ) : null
        }
      />
    );

  return (
    <EndScreen
      business={business}
      sector={sector}
      reached={reached}
      diag={diag}
      tag={tag}
      steps={STEPS}
      variant={variant}
      form={form}
      onForm={(patch) => setForm((f) => ({ ...f, ...patch }))}
      onRestart={restart}
      onReplay={() => {
        trackEvent(`${tag}:volver-a-ver`);
        setMidCard("closed");
        setStep(0);
        setStage("story");
      }}
    />
  );
}

/* ───────────────────────── Entrada de la v2 ───────────────────────── */

/** Quién está detrás: dos personas reales, cerca. Da confianza antes de dejar
 *  el teléfono. */
function Founders() {
  return (
    <p className="sd-founders">
      <span className="sd-founders-faces" aria-hidden>
        <i>AM</i>
        <i>AG</i>
      </span>
      <span>
        Te llamamos nosotros, <strong>Alejandro y Abel</strong>, desde Terrassa
        e Igualada.
      </span>
    </p>
  );
}

/** La misma pantalla con la que acaba el reel: «Pruébalo con el nombre de tu
 *  negocio» y el botón «Crear mi demo». Así nadie duda de si está en el sitio. */
function StartV2({
  name,
  onName,
  sector,
  onSector,
  onStart,
  onCall,
}: {
  name: string;
  onName: (v: string) => void;
  sector: Sector;
  onSector: (s: Sector) => void;
  onStart: () => void;
  onCall: () => void;
}) {
  const ok = name.trim().length >= 2;
  return (
    <div className="sd sd-start sd-v2">
      <header className="sd-top">
        <span className="sd-v2-brand">
          <AnaxLogo className="sd-logo" title="ANAX" />
          <span>Reservas</span>
        </span>
      </header>
      <main className="sd-start-main">
        <p className="sd-v2-kicker">{"// demo interactiva · 1 minuto"}</p>
        <h1 className="sd-v2-title">
          Pruébalo con el nombre de <span>tu negocio</span>
        </h1>
        <p className="sd-lead">
          Mira cómo tu asistente contesta el WhatsApp a las 11 de la noche y te
          deja la cita en la agenda, con tu nombre.
        </p>
        <form
          className="sd-start-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) onStart();
          }}
        >
          <label className="sd-field">
            <span>¿Cómo se llama tu negocio?</span>
            <input
              value={name}
              onChange={(e) => onName(e.target.value)}
              placeholder="Tu negocio"
              maxLength={60}
              autoComplete="organization"
              required
              minLength={2}
            />
          </label>
          <fieldset className="sd-v2-sectors">
            <legend>¿A qué te dedicas?</legend>
            {SECTOR_ORDER.map((id) => {
              const Icon = sectorIcons[id];
              return (
                <label key={id} className={sector === id ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="sector"
                    value={id}
                    checked={sector === id}
                    onChange={() => onSector(id)}
                  />
                  <Icon size={16} aria-hidden />
                  {SHORT_LABEL[id]}
                </label>
              );
            })}
          </fieldset>
          <button className="sd-primary sd-v2-cta" disabled={!ok}>
            Crear mi demo <ArrowRight size={20} aria-hidden />
          </button>
        </form>
        <ul className="sd-v2-trust">
          <li>
            <Check size={16} aria-hidden /> Primer mes gratis
          </li>
          <li>
            <Check size={16} aria-hidden /> Te lo montamos en una semana
          </li>
          <li>
            <Check size={16} aria-hidden /> Tu mismo número de WhatsApp
          </li>
        </ul>
        <button className="sd-v2-call" onClick={onCall}>
          <Phone size={16} aria-hidden /> Prefiero que me llaméis
        </button>
        <Founders />
      </main>
    </div>
  );
}

/* ───────────────────────── El diagnóstico ───────────────────────── */

const QUIZ_ORDER: Question[] = ["messages", "closed", "noShows"];
/** Pasos del cuestionario: negocio, tres preguntas de dolor y el nombre. */
const QUIZ_STEPS = 2 + QUIZ_ORDER.length;

function Quiz({
  index,
  onIndex,
  sector,
  onSector,
  answers,
  onAnswer,
  name,
  onName,
  onDone,
}: {
  index: number;
  onIndex: (n: number) => void;
  sector: Sector;
  onSector: (s: Sector) => void;
  answers: Partial<Answers>;
  onAnswer: (q: Question, id: string) => void;
  name: string;
  onName: (v: string) => void;
  onDone: () => void;
}) {
  const go = (n: number) => {
    onIndex(n);
    trackEvent(`diagnostico:pregunta-${n + 1}`);
    window.scrollTo({ top: 0 });
  };
  // Un toque elige y pasa a la siguiente, con una pausa corta para que se vea.
  const choose = (fn: () => void) => {
    fn();
    setTimeout(() => go(index + 1), 220);
  };
  const question =
    index >= 1 && index <= QUIZ_ORDER.length ? QUIZ_ORDER[index - 1] : null;
  return (
    <div className="sd sd-start sd-quiz">
      <header className="sd-top sd-quiz-top">
        {index > 0 ? (
          <button
            className="sd-back"
            onClick={() => go(index - 1)}
            aria-label="Pregunta anterior"
          >
            ‹ Atrás
          </button>
        ) : (
          <AnaxLogo className="sd-logo" title="ANAX" />
        )}
        <span className="sd-quiz-count">
          {index + 1} de {QUIZ_STEPS}
        </span>
      </header>
      <div className="sd-quiz-bar" aria-hidden>
        <span style={{ width: `${((index + 1) / QUIZ_STEPS) * 100}%` }} />
      </div>
      <main className="sd-start-main" key={index}>
        {index === 0 && (
          <>
            <p className="sd-kicker">
              <Sparkles size={16} aria-hidden /> Diagnóstico gratis · 30
              segundos
            </p>
            <h1>Cuéntame de tu negocio y te digo cómo puedo ayudarte.</h1>
            <p className="sd-lead">Empezamos: ¿a qué te dedicas?</p>
            <div className="sd-options sd-options-grid">
              {SECTOR_ORDER.map((id) => {
                const Icon = sectorIcons[id];
                return (
                  <button
                    key={id}
                    className={`sd-option${sector === id ? " is-selected" : ""}`}
                    aria-pressed={sector === id}
                    onClick={() => choose(() => onSector(id))}
                  >
                    <Icon size={26} aria-hidden />
                    {SHORT_LABEL[id]}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {question && (
          <>
            <h1>{QUESTIONS[question].title}</h1>
            <div className="sd-options">
              {QUESTIONS[question].options.map((o) => (
                <button
                  key={o.id}
                  className={`sd-option${answers[question] === o.id ? " is-selected" : ""}`}
                  aria-pressed={answers[question] === o.id}
                  onClick={() => choose(() => onAnswer(question, o.id))}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}
        {index === QUIZ_STEPS - 1 && (
          <form
            className="sd-start-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length >= 2) onDone();
            }}
          >
            <h1>Última: ¿cómo se llama tu negocio?</h1>
            <p className="sd-lead">
              Para preparar tu diagnóstico con tu nombre.
            </p>
            <label className="sd-field">
              <span>Nombre del negocio</span>
              <input
                value={name}
                onChange={(e) => onName(e.target.value)}
                placeholder={`Por ejemplo: ${SECTOR_PRESETS[sector].example}`}
                maxLength={60}
                autoComplete="organization"
                autoFocus
                required
                minLength={2}
              />
            </label>
            <button className="sd-primary" disabled={name.trim().length < 2}>
              Ver mi diagnóstico
              <ArrowRight size={20} aria-hidden />
            </button>
            <p className="sd-reassure">Sin registrarte · Sin dar tu teléfono</p>
          </form>
        )}
      </main>
    </div>
  );
}

/** v2: tres preguntas con el nombre de su negocio, justo después de ver la
 *  historia. Un toque por pregunta; quien ya lo tiene claro puede saltarlas. */
const QUESTION_TITLES_V2: Record<Question, (business: string) => string> = {
  messages: (b) =>
    `¿Cuántos WhatsApp recibe ${b} al día para pedir o cambiar cita?`,
  closed: (b) =>
    `¿Cuántos llegan con ${b} cerrado o mientras atiendes a alguien?`,
  noShows: () => "¿Cuántos clientes te fallan a la semana sin avisar?",
};
function QuizV2({
  business,
  index,
  onIndex,
  answers,
  onAnswer,
  onDone,
  onCall,
}: {
  business: string;
  index: number;
  onIndex: (n: number) => void;
  answers: Partial<Answers>;
  onAnswer: (q: Question, id: string) => void;
  onDone: (answers: Answers) => void;
  onCall: () => void;
}) {
  const i = Math.min(Math.max(index, 0), QUIZ_ORDER.length - 1);
  const question = QUIZ_ORDER[i];
  const last = i === QUIZ_ORDER.length - 1;
  // Un toque elige y pasa a la siguiente, con una pausa corta para que se vea.
  function choose(id: string) {
    onAnswer(question, id);
    const next = { ...answers, [question]: id };
    setTimeout(() => (last ? onDone(next as Answers) : onIndex(i + 1)), 220);
  }
  return (
    <div className="sd sd-start sd-quiz sd-v2">
      <header className="sd-top sd-quiz-top">
        {i > 0 ? (
          <button
            className="sd-back"
            onClick={() => onIndex(i - 1)}
            aria-label="Pregunta anterior"
          >
            ‹ Atrás
          </button>
        ) : (
          <AnaxLogo className="sd-logo" title="ANAX" />
        )}
        <span className="sd-quiz-count">
          Pregunta {i + 1} de {QUIZ_ORDER.length}
        </span>
      </header>
      <div className="sd-quiz-bar" aria-hidden>
        <span style={{ width: `${((i + 1) / QUIZ_ORDER.length) * 100}%` }} />
      </div>
      <main className="sd-start-main" key={i}>
        {i === 0 && (
          <p className="sd-v2-kicker">
            {`// 3 preguntas · y te digo cuánto ganaría ${business}`}
          </p>
        )}
        <h1>{QUESTION_TITLES_V2[question](business)}</h1>
        <div className="sd-options">
          {QUESTIONS[question].options.map((o) => (
            <button
              key={o.id}
              className={`sd-option${answers[question] === o.id ? " is-selected" : ""}`}
              aria-pressed={answers[question] === o.id}
              onClick={() => choose(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <button className="sd-v2-call" onClick={onCall}>
          <Phone size={16} aria-hidden /> Prefiero que me llaméis ya
        </button>
      </main>
    </div>
  );
}

/** v2: el resultado de las preguntas, arriba del formulario. Lo que se le
 *  escapa (empuja) y lo que recuperaría (da buen sabor de boca). */
function ResultV2({
  business,
  sector,
  diag,
}: {
  business: string;
  sector: Sector;
  diag: Diagnosis;
}) {
  const service = SECTOR_PRESETS[sector].services.fisio;
  const big = diag.total >= 150;
  return (
    <section className="sd-result" aria-labelledby="sd-result-title">
      <p className="sd-kicker">
        <Sparkles size={16} aria-hidden /> Tu resultado
      </p>
      <h1 id="sd-result-title">
        {big ? (
          <>
            A {business} se le escapan unos <strong>{money(diag.total)}</strong>{" "}
            al mes
          </>
        ) : (
          <>
            En {business} pasas <strong>{diag.hours} horas</strong> al mes
            contestando WhatsApp
          </>
        )}
      </h1>
      <p className="sd-result-gain">
        <Check size={18} aria-hidden />
        <span>
          {big
            ? `Con tu asistente recuperarías la mayoría, y ${diag.hours} horas al mes de móvil.`
            : "Con tu asistente, ese tiempo vuelve a ser tuyo."}
        </span>
      </p>
      <ul className="sd-result-list">
        {diag.lostMessages > 0 && (
          <li>
            <span aria-hidden>💬</span>
            <span>
              <strong>{money(diag.lostMessages)}</strong> en WhatsApp que llegan
              cerrado u ocupado y se van a otro sitio
            </span>
          </li>
        )}
        {diag.lostNoShows > 0 && (
          <li>
            <span aria-hidden>📅</span>
            <span>
              <strong>{money(diag.lostNoShows)}</strong> en clientes que no
              vienen y un recordatorio habría salvado
            </span>
          </li>
        )}
      </ul>
      <p className="sd-diag-note">
        Estimación prudente: 2 de cada 10 mensajes sin contestar a tiempo, la
        mitad de las ausencias y el precio de {service.name.toLowerCase()} (
        {euros(service.price)}).
      </p>
    </section>
  );
}

function DiagnosisScreen({
  business,
  sector,
  diag,
  onNext,
}: {
  business: string;
  sector: Sector;
  diag: Diagnosis;
  onNext: () => void;
}) {
  const service = SECTOR_PRESETS[sector].services.fisio;
  const big = diag.total >= 150;
  return (
    <div className="sd sd-start sd-diag">
      <header className="sd-top">
        <AnaxLogo className="sd-logo" title="ANAX" />
      </header>
      <main className="sd-start-main">
        <p className="sd-kicker">
          <Sparkles size={16} aria-hidden /> Tu diagnóstico
        </p>
        {big ? (
          <>
            <p className="sd-diag-pre">{business} podría estar perdiendo</p>
            <p className="sd-diag-total">
              unos <strong>{money(diag.total)}</strong> al mes
            </p>
            <p className="sd-lead">
              en citas que no llegan a reservarse y clientes que no vienen.
            </p>
          </>
        ) : (
          <>
            <p className="sd-diag-pre">{business} pasa cada mes</p>
            <p className="sd-diag-total">
              <strong>{diag.hours} horas</strong>
            </p>
            <p className="sd-lead">contestando WhatsApp. Ese tiempo es tuyo.</p>
          </>
        )}
        <ul className="sd-diag-list">
          {diag.lostMessages > 0 && (
            <li style={{ animationDelay: "0.3s" }}>
              <span className="sd-diag-icon" aria-hidden>
                💬
              </span>
              <span>
                <strong>{money(diag.lostMessages)} al mes</strong>
                De tus ~{diag.messagesPerDay} WhatsApp al día,{" "}
                {diag.labels.closed.toLowerCase()} te llegan cerrado u ocupado.
                Algunos se van a otro sitio.
              </span>
            </li>
          )}
          {diag.lostNoShows > 0 && (
            <li style={{ animationDelay: "0.6s" }}>
              <span className="sd-diag-icon" aria-hidden>
                📅
              </span>
              <span>
                <strong>{money(diag.lostNoShows)} al mes</strong>
                Te fallan {diag.labels.noShows.toLowerCase()} clientes a la
                semana. Un recordatorio evita la mitad.
              </span>
            </li>
          )}
          <li style={{ animationDelay: "0.9s" }}>
            <span className="sd-diag-icon" aria-hidden>
              ⏱️
            </span>
            <span>
              <strong>{diag.hours} horas al mes</strong>
              Lo que pasas contestando WhatsApp en vez de atender.
            </span>
          </li>
        </ul>
        <p className="sd-diag-note">
          Estimación prudente con el precio de {service.name.toLowerCase()} (
          {euros(service.price)}).
        </p>
        <button className="sd-primary" onClick={onNext}>
          Ver cómo lo soluciono en {business}
          <ArrowRight size={20} aria-hidden />
        </button>
      </main>
    </div>
  );
}

/* ───────────────────────── La historia ───────────────────────── */

function Story({
  step,
  order,
  variant,
  business,
  sector,
  diag,
  onStep,
  onWant,
  midCard,
}: {
  step: number;
  order: number[];
  variant: Variant;
  business: string;
  sector: Sector;
  diag: Diagnosis | null;
  onStep: (n: number) => void;
  onWant: () => void;
  midCard: React.ReactNode;
}) {
  const [paused, setPaused] = useState(false);
  const bar = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const held = useRef<{ at: number; timer?: ReturnType<typeof setTimeout> }>({
    at: 0,
  });
  const [holding, setHolding] = useState(false);
  const stopped = paused || holding;

  // Avance automático: la barra de arriba se llena y pasa al siguiente paso.
  useEffect(() => {
    elapsed.current = 0;
  }, [step]);
  useEffect(() => {
    if (stopped) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const k = Math.min(1, elapsed.current / DURATIONS[order[step]]);
      if (bar.current) bar.current.style.transform = `scaleX(${k})`;
      if (k >= 1) onStep(step + 1);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step, stopped, onStep, order]);
  // Si cambia de pestaña o bloquea el móvil, se para.
  useEffect(() => {
    const onHide = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onStep(step + 1);
      if (e.key === "ArrowLeft") onStep(step - 1);
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, onStep]);

  // Como en las historias de Instagram: tocar a la derecha avanza, a la
  // izquierda vuelve y mantener pulsado pausa.
  function down() {
    held.current.at = performance.now();
    held.current.timer = setTimeout(() => setHolding(true), 220);
  }
  function up(side: "prev" | "next") {
    clearTimeout(held.current.timer);
    const long = performance.now() - held.current.at > 220;
    setHolding(false);
    if (!long) onStep(side === "next" ? step + 1 : step - 1);
  }

  const s = SCENES(business, sector, diag, variant)[order[step]];
  return (
    <div
      className={`sd sd-story${stopped ? " is-paused" : ""}${midCard ? " has-card" : ""}`}
    >
      <div className="sd-progress" aria-hidden>
        {order.map((_, i) => (
          <span key={i} className="sd-progress-track">
            <span
              ref={i === step ? bar : undefined}
              className="sd-progress-fill"
              style={{
                transform: `scaleX(${i < step ? 1 : 0})`,
              }}
            />
          </span>
        ))}
      </div>
      <header className="sd-story-top">
        <span className="sd-who">
          <span className="sd-who-icon" aria-hidden>
            <AnaxLogo title="" />
          </span>
          <span>
            <strong>{business}</strong>
            <small>
              Paso {step + 1} de {order.length}
            </small>
          </span>
        </span>
        <button
          className="sd-icon"
          aria-label={paused ? "Seguir" : "Pausar"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
        <button className="sd-want" onClick={onWant}>
          Lo quiero
        </button>
      </header>
      <div className="sd-caption" aria-live="polite" key={`c${step}`}>
        <h2>{s.title}</h2>
        {s.sub && <p>{s.sub}</p>}
      </div>
      <div className="sd-stage" key={`s${step}`}>
        {s.scene}
      </div>
      <div className="sd-taps">
        <button
          className="sd-tap sd-tap-prev"
          aria-label="Paso anterior"
          onPointerDown={down}
          onPointerUp={() => up("prev")}
          onPointerLeave={() => setHolding(false)}
        />
        <button
          className="sd-tap sd-tap-next"
          aria-label="Paso siguiente"
          onPointerDown={down}
          onPointerUp={() => up("next")}
          onPointerLeave={() => setHolding(false)}
        />
      </div>
      <p className="sd-hint" aria-hidden>
        {paused
          ? "En pausa · toca ▶ para seguir"
          : "Toca a la derecha para avanzar"}
      </p>
      {midCard}
    </div>
  );
}

/** Lo que se ve en cada paso: un titular corto y una escena muy visual. */
function SCENES(
  business: string,
  sector: Sector,
  diag: Diagnosis | null,
  variant: Variant = "v1",
) {
  const v2 = variant === "v2";
  const service = SECTOR_PRESETS[sector].services.fisio.name;
  const price = SECTOR_PRESETS[sector].services.fisio.price;
  const lower = service.charAt(0).toLowerCase() + service.slice(1);
  const person = "Marta";
  // Resumen del día: con diagnóstico, a la escala de su negocio.
  const talks = diag ? diag.messagesPerDay : 11;
  const booked = diag ? Math.max(2, Math.round(talks * 0.5)) : 6;
  return [
    {
      title: `Son las 23:40 y ${business} ya ha cerrado.`,
      sub: diag
        ? `De tus ~${diag.messagesPerDay} WhatsApp al día, ${diag.labels.closed.toLowerCase()} te llegan así.`
        : "Pero una clienta te escribe por WhatsApp.",
      scene: (
        <div className="sd-scene">
          <Role who="you" />
          <div className="sd-night">
            <span className="sd-night-moon" aria-hidden>
              🌙
            </span>
            <strong className="sd-night-clock">23:40</strong>
            <div className="sd-night-tags">
              <span>🔒 Cerrado</span>
              <span>😴 Tú, descansando</span>
            </div>
          </div>
          <div className="sd-push" style={{ animationDelay: "0.9s" }}>
            <span className="sd-push-app" aria-hidden>
              <WhatsAppIcon size={20} />
            </span>
            <span>
              <small>WhatsApp · ahora</small>
              <strong>{person}</strong>
              <span>Hola! ¿Tenéis hueco el jueves para {lower}?</span>
            </span>
          </div>
        </div>
      ),
    },
    {
      title: "Tu asistente le contesta al momento.",
      sub: "Le ofrece las horas libres de tu agenda.",
      scene: (
        <div className="sd-scene">
          <Role who="client" />
          <Chat business={business} time="23:40">
            <Bubble from="client" time="23:40">
              ¿Tenéis hueco el jueves para {lower}?
            </Bubble>
            <Typing delay={0.3} />
            <Bubble from="agent" delay={1.5} time="23:40">
              ¡Hola {person}! 😊 El jueves tengo libre a las 10:00, a las 12:30
              o a las 17:30. ¿Cuál te va mejor?
            </Bubble>
            <Choices delay={2.2} items={["10:00", "12:30", "17:30"]} />
          </Chat>
          <Sticker delay={1.8} tone="blue" className="sd-sticker-right">
            ⚡ En 3 segundos
          </Sticker>
        </div>
      ),
    },
    {
      title: "Ella elige hora. ¡Cita reservada!",
      sub: "Sin llamadas y sin esperar a que abras.",
      scene: (
        <div className="sd-scene">
          <Role who="client" />
          <Chat business={business} time="23:41">
            <Bubble from="agent" time="23:40">
              ¿Cuál te va mejor?
            </Bubble>
            <Choices items={["10:00", "12:30", "17:30"]} tap />
            <Bubble from="client" delay={1.4} time="23:41">
              17:30 perfecto
            </Bubble>
            <Bubble from="agent" delay={2.1} time="23:41">
              ¡Hecho! Te espero el jueves a las 17:30.
            </Bubble>
          </Chat>
          <div className="sd-stamp" style={{ animationDelay: "2.9s" }}>
            <Check size={30} aria-hidden />
            <span>
              <strong>Cita reservada</strong>
              <small>Jueves · 17:30</small>
            </span>
          </div>
        </div>
      ),
    },
    {
      title: "Y aparece sola en tu agenda.",
      sub: "Sin que tú tocaras el móvil.",
      scene: (
        <div className="sd-scene">
          <Role who="you" />
          <Agenda business={business} person={person} service={service} />
          <Sticker delay={2.2} tone="green" className="sd-sticker-below">
            ✋ Tú no has hecho nada
          </Sticker>
        </div>
      ),
    },
    {
      title: "El día antes, se la recuerda.",
      sub:
        diag && diag.noShowsPerWeek > 0
          ? `Te fallan ${diag.labels.noShows.toLowerCase()} clientes a la semana. Así, muchos menos.`
          : "Para que no se le olvide venir.",
      scene: (
        <div className="sd-scene">
          <Role who="client" />
          <div className="sd-days" aria-hidden>
            <span className="sd-day">
              <small>Miércoles</small>
              <strong>🔔</strong>
              <em>Recordatorio</em>
            </span>
            <span className="sd-days-arrow">→</span>
            <span className="sd-day is-target">
              <small>Jueves</small>
              <strong>17:30</strong>
              <em>La cita ✅</em>
            </span>
          </div>
          <Chat business={business} time="10:00" compact>
            <Bubble from="agent" delay={0.6} time="10:00">
              Hola {person} 👋 Te recuerdo tu cita de mañana a las 17:30.
              ¿Vienes?
            </Bubble>
            <Bubble from="client" delay={1.8} time="10:02">
              ¡Sí, allí estaré! 👍
            </Bubble>
          </Chat>
        </div>
      ),
    },
    {
      title: v2 ? "Si te necesita, te avisa." : "¿No sabe algo? Te avisa a ti.",
      sub: "Nunca se inventa una respuesta.",
      scene: (
        <div className="sd-scene">
          <Role who="client" />
          <Chat business={business} time="11:15" compact>
            <Bubble from="client" delay={0.3} time="11:15">
              ¿Hacéis precio para dos personas?
            </Bubble>
            <Bubble from="agent" delay={1.2} time="11:15">
              Eso lo decide el equipo 🙂 Te escriben enseguida.
            </Bubble>
          </Chat>
          <div
            className="sd-handoff"
            aria-hidden
            style={{ animationDelay: "2s" }}
          >
            ↓ te lo pasa a ti
          </div>
          <div className="sd-alert" style={{ animationDelay: "2.3s" }}>
            <span className="sd-bell" aria-hidden>
              <BellRing size={24} />
            </span>
            <span>
              <strong>{person} quiere hablar contigo</strong>
              <small>Contestas tú cuando puedas</small>
            </span>
          </div>
        </div>
      ),
    },
    {
      title: v2
        ? "Y en tu panel ves cuánto dinero te ha traído."
        : "Y cada día ves lo que te ha traído.",
      sub: v2
        ? "Tu agenda, tus clientes y tus números, desde el móvil."
        : "Desde tu móvil, de un vistazo.",
      scene: (
        <div className="sd-scene">
          <Role who="you" />
          <div className="sd-today">
            <div className="sd-today-head">
              <span>
                <WhatsAppIcon size={16} /> Tu asistente hoy
              </span>
              <em>● Activo</em>
            </div>
            <div className="sd-today-grid">
              <div className="sd-today-tile" style={{ animationDelay: "0.4s" }}>
                <strong>{talks}</strong>
                <small>conversaciones atendidas</small>
              </div>
              <div className="sd-today-tile" style={{ animationDelay: "0.8s" }}>
                <strong>{booked}</strong>
                <small>citas nuevas</small>
              </div>
              <div
                className="sd-today-tile is-money"
                style={{ animationDelay: "1.2s" }}
              >
                <strong>+{euros(price * booked)}</strong>
                <small>en citas reservadas</small>
              </div>
              <div className="sd-today-tile" style={{ animationDelay: "1.6s" }}>
                <strong>{talks * 4} min</strong>
                <small>que no has pasado al móvil</small>
              </div>
            </div>
          </div>
          <Sticker delay={2.4} tone="green" className="sd-sticker-below">
            💶 Y tú sin contestar ni un mensaje
          </Sticker>
        </div>
      ),
    },
    {
      title: `Así trabajaría para ${business}.`,
      sub: "Tú solo miras tu agenda.",
      scene: (
        <ul className="sd-grid">
          {[
            ["🌙", "Contesta de noche y en festivos"],
            ["⚡", "En segundos, sin esperas"],
            ["📅", "Reserva solo en tu agenda"],
            ["🔔", "Recuerda las citas"],
          ].map(([icon, text], i) => (
            <li key={text} style={{ animationDelay: `${0.2 + i * 0.35}s` }}>
              <span className="sd-grid-icon" aria-hidden>
                {icon}
              </span>
              {text}
            </li>
          ))}
        </ul>
      ),
    },
  ];
}

/** Céntimos a euros, sin decimales si son redondos: 8400 → «84 €». */
function euros(cents: number) {
  const value = cents / 100;
  return `${Number.isInteger(value) ? value : value.toFixed(2).replace(".", ",")} €`;
}

/** Etiqueta de quién está mirando: el móvil de la clienta o tu agenda. */
function Role({ who }: { who: "client" | "you" }) {
  return who === "client" ? (
    <span className="sd-role is-client">
      <WhatsAppIcon size={15} /> Lo que ve tu clienta
    </span>
  ) : (
    <span className="sd-role is-you">
      <UserRound size={15} aria-hidden /> Lo que ves tú
    </span>
  );
}
/** Pegatina grande que resume la idea del paso. */
function Sticker({
  children,
  delay = 0,
  tone,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  tone: "blue" | "green";
  className?: string;
}) {
  return (
    <span
      className={`sd-sticker is-${tone} ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </span>
  );
}

function Chat({
  business,
  time,
  compact,
  children,
}: {
  business: string;
  time: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`sd-phone${compact ? " is-compact" : ""}`}>
      <div className="sd-phone-status" aria-hidden>
        <span>{time}</span>
        <i />
      </div>
      <div className="sd-phone-head">
        <span className="sd-phone-avatar" aria-hidden>
          {business.charAt(0).toUpperCase()}
        </span>
        <span>
          <strong>{business}</strong>
          <small>en línea</small>
        </span>
      </div>
      <div className="sd-phone-body">{children}</div>
    </div>
  );
}
function Bubble({
  from,
  delay = 0,
  time,
  children,
}: {
  from: "client" | "agent";
  delay?: number;
  time: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`sd-bubble from-${from}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {from === "agent" && <span className="sd-bubble-who">Tu asistente</span>}
      <span>{children}</span>
      <small>{time}</small>
    </div>
  );
}
function Typing({ delay = 0 }: { delay?: number }) {
  return (
    <div
      className="sd-typing"
      style={{ animationDelay: `${delay}s` }}
      aria-label="Escribiendo…"
    >
      <i />
      <i />
      <i />
    </div>
  );
}
function Choices({
  items,
  delay = 0,
  tap,
}: {
  items: string[];
  delay?: number;
  /** Muestra un dedo que toca la opción elegida. */
  tap?: boolean;
}) {
  return (
    <div
      className={`sd-choices${tap ? " is-tapping" : ""}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {items.map((t) => {
        const picked = t.startsWith("17") || t.startsWith("Sí");
        return (
          <span key={t} className={picked ? "is-picked" : ""}>
            {t}
            {tap && picked && (
              <i className="sd-finger" aria-hidden>
                👆
              </i>
            )}
          </span>
        );
      })}
    </div>
  );
}
function Agenda({
  business,
  person,
  service,
}: {
  business: string;
  person: string;
  service: string;
}) {
  const rows: [string, string, string][] = [
    ["10:00", "Laura G.", service],
    ["12:30", "Libre", ""],
    ["16:00", "Pedro S.", service],
  ];
  return (
    <div className="sd-agenda">
      <div className="sd-agenda-card">
        <div className="sd-agenda-head">
          <strong>📅 Tu agenda · jueves</strong>
          <small>{business}</small>
        </div>
        {rows.map(([t, who, what]) => (
          <div key={t} className={`sd-row${who === "Libre" ? " is-free" : ""}`}>
            <span className="sd-row-time">{t}</span>
            <span>
              <strong>{who}</strong>
              {what && <small>{what}</small>}
            </span>
          </div>
        ))}
        <div className="sd-row is-slot">
          <span className="sd-row-time">17:30</span>
          <div className="sd-row-fly">
            <span>
              <strong>
                {person} <WhatsAppIcon size={14} />
              </strong>
              <small>{service}</small>
            </span>
            <span className="sd-row-tag">Nueva</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── El cierre ───────────────────────── */

const privacyHref =
  LEGAL_LINKS.find((l) => l.label === "Privacidad")?.href || "#";
const CALLBACKS: { id: Callback; label: string }[] = [
  { id: "ahora", label: "Ahora mismo" },
  { id: "mañana", label: "Por la mañana" },
  { id: "tarde", label: "Por la tarde" },
];

function EndScreen({
  business,
  sector,
  reached,
  onReplay,
  diag,
  tag,
  form,
  onForm,
  onRestart,
  steps,
  variant,
}: {
  business: string;
  sector: Sector;
  reached: number;
  onReplay: () => void;
  diag: Diagnosis | null;
  tag: string;
  steps: number;
  variant: Variant;
  form: LeadForm;
  onForm: (patch: Partial<LeadForm>) => void;
  onRestart: () => void;
}) {
  const { person, phone, callback, privacy } = form;
  // v2 con las preguntas hechas: resultado y formulario en la misma pantalla.
  const result = variant === "v2" ? diag : null;
  useEffect(() => trackEvent(`${tag}:formulario`), [tag]);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    form.sent ? "sent" : "idle",
  );
  const [error, setError] = useState("");
  const wa = whatsappUrl(
    `Hola, he hecho el diagnóstico de ANAX para ${business} y me interesa. ¿Me contáis más?`,
  );
  // Si el formulario no se puede enviar, los mismos datos van por WhatsApp.
  const waWithData = whatsappUrl(
    [
      `Hola, soy ${person.trim() || "…"} de ${business}.`,
      phone.trim() ? `Mi teléfono es ${phone.trim()}.` : "",
      `Prefiero que me llaméis ${CALLBACKS.find((c) => c.id === callback)?.label.toLowerCase()}.`,
      diag ? `Mi diagnóstico: ${diagnosisLine(diag)}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  );
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!privacy) {
      setError("Marca la casilla de privacidad para que podamos llamarte.");
      setStatus("error");
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: person,
          business,
          type: SECTOR_PRESETS[sector].label,
          phone,
          callback,
          message: [
            diag ? `Diagnóstico: ${diagnosisLine(diag)}.` : "",
            `Vio la demo hasta el paso ${reached + 1} de ${steps}.`,
          ]
            .filter(Boolean)
            .join(" "),
          privacy,
          website: "",
          origin: tag,
          page: (window.location.pathname + window.location.search).slice(
            0,
            200,
          ),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          data.error ||
            "No hemos podido enviar tus datos. Escríbenos por WhatsApp.",
        );
      trackEvent(`${tag}:lead:${callback}`);
      onForm({ sent: true });
      setStatus("sent");
    } catch (err) {
      trackEvent(`${tag}:lead-error`);
      setError((err as Error).message);
      setStatus("error");
    }
  }
  return (
    <div className="sd sd-end">
      <header className="sd-top">
        <AnaxLogo className="sd-logo" title="ANAX" />
      </header>
      <main className="sd-end-main">
        {status === "sent" ? (
          <section className="sd-done" role="status">
            <span className="sd-done-icon" aria-hidden>
              <Check size={30} />
            </span>
            <h1>¡Hecho, {person.split(" ")[0] || "gracias"}!</h1>
            <p>
              {callback === "ahora"
                ? `Te llamamos en unos minutos al ${phone}.`
                : `Te llamamos ${callback === "mañana" ? "por la mañana" : "por la tarde"} al ${phone}.`}{" "}
              Si nos escribes fuera de horario, te llamamos a primera hora.
            </p>
            <Link
              className="sd-secondary"
              href="/demo"
              data-cta="diagnostico-pruebalo"
            >
              Mientras, pruébalo tú <ArrowRight size={18} aria-hidden />
            </Link>
          </section>
        ) : (
          <>
            {result ? (
              <>
                <ResultV2 business={business} sector={sector} diag={result} />
                <h2 className="sd-result-ask">
                  ¿Te llamamos y lo dejamos funcionando en {business}?
                </h2>
                <ul className="sd-v2-trust">
                  <li>
                    <Check size={16} aria-hidden /> Primer mes gratis
                  </li>
                  <li>
                    <Check size={16} aria-hidden /> Listo en una semana
                  </li>
                  <li>
                    <Check size={16} aria-hidden /> Tu mismo WhatsApp
                  </li>
                </ul>
              </>
            ) : (
              <>
                <p className="sd-kicker">
                  <Sparkles size={16} aria-hidden /> Primeros {LAUNCH_SLOTS}{" "}
                  negocios: instalación gratis y el primer mes sin coste
                </p>
                <h1>
                  {diag && diag.total >= 150
                    ? `¿Recuperamos esos ${money(diag.total)} al mes en ${business}?`
                    : `¿Lo quieres así en ${business}?`}
                </h1>
                <ul className="sd-promises">
                  <li>
                    <Check size={18} aria-hidden /> Sigues usando tu mismo
                    número de WhatsApp
                  </li>
                  <li>
                    <Check size={18} aria-hidden /> Te lo dejamos funcionando en
                    una semana, con tus servicios y horarios
                  </li>
                  <li>
                    <Check size={18} aria-hidden /> Un mes gratis y sin
                    permanencia
                  </li>
                </ul>
              </>
            )}
            {variant === "v2" && !result && <Founders />}
            <form className="sd-lead-form" onSubmit={send}>
              <label className="sd-field">
                <span>Tu nombre</span>
                <span className="sd-input">
                  <UserRound size={18} aria-hidden />
                  <input
                    value={person}
                    onChange={(e) => onForm({ person: e.target.value })}
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Cómo te llamas"
                  />
                </span>
              </label>
              <label className="sd-field">
                <span>Tu teléfono</span>
                <span className="sd-input">
                  <Phone size={18} aria-hidden />
                  <input
                    value={phone}
                    onChange={(e) => onForm({ phone: e.target.value })}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    pattern="[0-9\s+\(\)\-]{9,22}"
                    maxLength={30}
                    placeholder="600 000 000"
                  />
                </span>
              </label>
              <fieldset className="sd-callback">
                <legend>¿Cuándo te llamamos?</legend>
                {CALLBACKS.map((c) => (
                  <label
                    key={c.id}
                    className={callback === c.id ? "is-selected" : ""}
                  >
                    <input
                      type="radio"
                      name="callback"
                      value={c.id}
                      checked={callback === c.id}
                      onChange={() => onForm({ callback: c.id })}
                    />
                    {c.label}
                  </label>
                ))}
              </fieldset>
              <label className="sd-privacy">
                <input
                  type="checkbox"
                  checked={privacy}
                  onChange={(e) => onForm({ privacy: e.target.checked })}
                />
                <span>
                  Acepto la{" "}
                  <a
                    href={privacyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    política de privacidad
                  </a>{" "}
                  y que me llaméis sobre este servicio.
                </span>
              </label>
              {status === "error" && (
                <div className="sd-error" role="alert">
                  <p>{error}</p>
                  {privacy && (
                    <a
                      className="sd-wa sd-wa-small"
                      href={waWithData}
                      data-cta="diagnostico-formulario-whatsapp"
                      onClick={() => trackEvent(`${tag}:formulario-whatsapp`)}
                    >
                      <WhatsAppIcon size={18} /> Enviarlo por WhatsApp
                    </a>
                  )}
                </div>
              )}
              <button className="sd-primary" disabled={status === "sending"}>
                {status === "sending" ? (
                  <>
                    <Loader2 size={20} className="cf-spin" aria-hidden />{" "}
                    Enviando…
                  </>
                ) : (
                  <>
                    <Phone size={20} aria-hidden /> Llamadme
                  </>
                )}
              </button>
            </form>
            {result && <Founders />}
            <a
              className="sd-wa"
              href={wa}
              data-cta="diagnostico-whatsapp"
              onClick={() => trackEvent(`${tag}:whatsapp`)}
            >
              <WhatsAppIcon size={20} /> Prefiero escribiros por WhatsApp
            </a>
            <div className="sd-end-links">
              <button className="sd-link" onClick={onReplay}>
                <RotateCcw size={16} aria-hidden /> Volver a verlo
              </button>
              <Link
                className="sd-link"
                href="/demo"
                data-cta="diagnostico-pruebalo"
                onClick={() => trackEvent(`${tag}:pruebalo`)}
              >
                Pruébalo tú <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
            <button className="sd-restart" onClick={onRestart}>
              {variant === "v2"
                ? "Empezar de nuevo"
                : "Empezar el diagnóstico de nuevo"}
            </button>
          </>
        )}
      </main>
    </div>
  );
}
