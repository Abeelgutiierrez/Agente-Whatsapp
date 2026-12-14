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
import type { Sector } from "@/domain/types";
import { LAUNCH_SLOTS, LEGAL_LINKS, whatsappUrl } from "@/config/site";
import { api } from "@/lib/http";
import { trackEvent } from "@/lib/track";
import { AnaxLogo } from "./brand";
import { sectorIcons } from "./sector-icon";
import { WhatsAppIcon } from "./whatsapp-icon";

/** Gancho del anuncio: el titular de la entrada repite lo que dice el reel. */
export type Hook = "mensajes" | "noche" | "tiempo" | "ausencias";
const HOOKS: Record<Hook, { title: string; lead: string }> = {
  mensajes: {
    title: "¿Cuántos WhatsApp se te quedan sin contestar?",
    lead: "Mira en 1 minuto cómo un asistente los contesta por ti y te llena la agenda. Con el nombre de tu negocio.",
  },
  noche: {
    title: "¿Te escriben para pedir cita cuando ya has cerrado?",
    lead: "Mira en 1 minuto cómo un asistente reserva esas citas por ti, a cualquier hora. Con el nombre de tu negocio.",
  },
  tiempo: {
    title: "¿Cuánto tiempo pasas contestando WhatsApp?",
    lead: "Mira en 1 minuto cómo un asistente lo hace por ti mientras tú trabajas. Con el nombre de tu negocio.",
  },
  ausencias: {
    title: "¿Cuántos clientes se olvidan de venir?",
    lead: "Mira en 1 minuto cómo un asistente reserva y recuerda las citas por ti. Con el nombre de tu negocio.",
  },
};
const SECTOR_ORDER: Sector[] = ["clinica", "peluqueria", "taller", "otro"];
const SHORT_LABEL: Record<Sector, string> = {
  clinica: "Clínica",
  peluqueria: "Peluquería o estética",
  taller: "Taller",
  otro: "Otro negocio",
};

type Stage = "start" | "story" | "end";
type Callback = "ahora" | "mañana" | "tarde";

// Duración de cada paso de la historia (ms). El 4 es el momento clave: más largo.
const DURATIONS = [6500, 7000, 7000, 8500, 7000, 7500, 8000, 7500];
const STEPS = DURATIONS.length;
/** Paso tras el que aparece la tarjeta de en medio (índice 0). */
const MID_CARD_AFTER = 3;

export function StoryDemo({
  hook,
  initialSector,
}: {
  hook: Hook;
  initialSector?: Sector;
}) {
  const [stage, setStage] = useState<Stage>("start");
  const [name, setName] = useState("");
  const [sector, setSector] = useState<Sector>(initialSector || "clinica");
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [midCard, setMidCard] = useState<"hidden" | "shown" | "closed">(
    "hidden",
  );
  const business = name.trim() || SECTOR_PRESETS[sector].example;

  useEffect(() => trackEvent(`demo-interactiva:entrada:${hook}`), [hook]);

  function begin(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return;
    trackEvent(`demo-interactiva:inicio:${sector}`);
    // La demo completa («Pruébalo tú») se prepara mientras ve la historia.
    api("admin", {
      action: "personalize",
      data: { name: name.trim(), sector },
    }).catch(() => {});
    setStep(0);
    setReached(0);
    setStage("story");
    window.scrollTo({ top: 0 });
  }
  const goStep = useCallback((n: number) => {
    if (n >= STEPS) {
      trackEvent("demo-interactiva:fin");
      setStage("end");
      return;
    }
    const next = Math.max(0, n);
    setStep(next);
    setReached((r) => Math.max(r, next));
    trackEvent(`demo-interactiva:paso-${next + 1}`);
  }, []);
  // La tarjeta de en medio sale justo después del momento clave (la cita en la
  // agenda) y se va sola al pasar al siguiente paso: no estorba al resto.
  useEffect(() => {
    if (stage !== "story") return;
    if (step === MID_CARD_AFTER + 1 && midCard === "hidden") {
      setMidCard("shown");
      trackEvent("demo-interactiva:tarjeta-medio");
    } else if (step > MID_CARD_AFTER + 1 && midCard === "shown")
      setMidCard("closed");
  }, [stage, step, midCard]);
  function wantIt(from: string) {
    trackEvent(`demo-interactiva:lo-quiero:${from}`);
    setStage("end");
  }

  if (stage === "start")
    return (
      <div className="sd sd-start">
        <header className="sd-top">
          <AnaxLogo className="sd-logo" title="ANAX" />
        </header>
        <main className="sd-start-main">
          <h1>{HOOKS[hook].title}</h1>
          <p className="sd-lead">{HOOKS[hook].lead}</p>
          <form className="sd-start-form" onSubmit={begin}>
            <label className="sd-field">
              <span>¿Cómo se llama tu negocio?</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Por ejemplo: ${SECTOR_PRESETS[sector].example}`}
                maxLength={60}
                autoComplete="organization"
                required
                minLength={2}
              />
            </label>
            <fieldset className="sd-sectors">
              <legend>¿A qué te dedicas?</legend>
              {SECTOR_ORDER.map((id) => {
                const Icon = sectorIcons[id];
                return (
                  <label
                    key={id}
                    className={sector === id ? "is-selected" : ""}
                  >
                    <input
                      type="radio"
                      name="sector"
                      value={id}
                      checked={sector === id}
                      onChange={() => setSector(id)}
                    />
                    <Icon size={22} aria-hidden />
                    <span>{SHORT_LABEL[id]}</span>
                  </label>
                );
              })}
            </fieldset>
            <button className="sd-primary" disabled={name.trim().length < 2}>
              Ver mi demo
              <ArrowRight size={20} aria-hidden />
            </button>
            <p className="sd-reassure">
              1 minuto · Sin registrarte · Sin dar tu teléfono
            </p>
          </form>
        </main>
      </div>
    );

  if (stage === "story")
    return (
      <Story
        step={step}
        business={business}
        sector={sector}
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
      onReplay={() => {
        trackEvent("demo-interactiva:volver-a-ver");
        setMidCard("closed");
        setStep(0);
        setStage("story");
      }}
    />
  );
}

/* ───────────────────────── La historia ───────────────────────── */

function Story({
  step,
  business,
  sector,
  onStep,
  onWant,
  midCard,
}: {
  step: number;
  business: string;
  sector: Sector;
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
      const k = Math.min(1, elapsed.current / DURATIONS[step]);
      if (bar.current) bar.current.style.transform = `scaleX(${k})`;
      if (k >= 1) onStep(step + 1);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step, stopped, onStep]);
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

  const s = SCENES(business, sector)[step];
  return (
    <div
      className={`sd sd-story${stopped ? " is-paused" : ""}${midCard ? " has-card" : ""}`}
    >
      <div className="sd-progress" aria-hidden>
        {DURATIONS.map((_, i) => (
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
              Paso {step + 1} de {STEPS}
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
function SCENES(business: string, sector: Sector) {
  const service = SECTOR_PRESETS[sector].services.fisio.name;
  const price = SECTOR_PRESETS[sector].services.fisio.price;
  const lower = service.charAt(0).toLowerCase() + service.slice(1);
  const person = "Marta";
  return [
    {
      title: `Son las 23:40 y ${business} ya ha cerrado.`,
      sub: "Pero una clienta te escribe por WhatsApp.",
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
      sub: "Para que no se le olvide venir.",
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
      title: "¿No sabe algo? Te avisa a ti.",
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
      title: "Y cada día ves lo que te ha traído.",
      sub: "Desde tu móvil, de un vistazo.",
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
                <strong>11</strong>
                <small>conversaciones atendidas</small>
              </div>
              <div className="sd-today-tile" style={{ animationDelay: "0.8s" }}>
                <strong>6</strong>
                <small>citas nuevas</small>
              </div>
              <div
                className="sd-today-tile is-money"
                style={{ animationDelay: "1.2s" }}
              >
                <strong>+{euros(price * 6)}</strong>
                <small>en citas reservadas</small>
              </div>
              <div className="sd-today-tile" style={{ animationDelay: "1.6s" }}>
                <strong>44 min</strong>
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
}: {
  business: string;
  sector: Sector;
  reached: number;
  onReplay: () => void;
}) {
  const [person, setPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [callback, setCallback] = useState<Callback>("ahora");
  const [privacy, setPrivacy] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [error, setError] = useState("");
  const wa = whatsappUrl(
    `Hola, he visto la demo de ANAX para ${business} y me interesa. ¿Me contáis más?`,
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
          message: `Vio la demo interactiva hasta el paso ${reached + 1} de ${STEPS}.`,
          privacy,
          website: "",
          origin: "demo-interactiva",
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
      trackEvent(`demo-interactiva:lead:${callback}`);
      setStatus("sent");
    } catch (err) {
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
              data-cta="demo-interactiva-pruebalo"
            >
              Mientras, pruébalo tú <ArrowRight size={18} aria-hidden />
            </Link>
          </section>
        ) : (
          <>
            <p className="sd-kicker">
              <Sparkles size={16} aria-hidden /> Primeros {LAUNCH_SLOTS}{" "}
              negocios: instalación gratis y el primer mes sin coste
            </p>
            <h1>¿Lo quieres así en {business}?</h1>
            <ul className="sd-promises">
              <li>
                <Check size={18} aria-hidden /> Sigues usando tu mismo número de
                WhatsApp
              </li>
              <li>
                <Check size={18} aria-hidden /> Te lo dejamos funcionando en una
                semana, con tus servicios y horarios
              </li>
              <li>
                <Check size={18} aria-hidden /> Un mes gratis y sin permanencia
              </li>
            </ul>
            <form className="sd-lead-form" onSubmit={send}>
              <label className="sd-field">
                <span>Tu nombre</span>
                <span className="sd-input">
                  <UserRound size={18} aria-hidden />
                  <input
                    value={person}
                    onChange={(e) => setPerson(e.target.value)}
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
                    onChange={(e) => setPhone(e.target.value)}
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
                      onChange={() => setCallback(c.id)}
                    />
                    {c.label}
                  </label>
                ))}
              </fieldset>
              <label className="sd-privacy">
                <input
                  type="checkbox"
                  checked={privacy}
                  onChange={(e) => setPrivacy(e.target.checked)}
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
                <p className="sd-error" role="alert">
                  {error}
                </p>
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
            <a
              className="sd-wa"
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              data-cta="demo-interactiva-whatsapp"
              onClick={() => trackEvent("demo-interactiva:whatsapp")}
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
                data-cta="demo-interactiva-pruebalo"
                onClick={() => trackEvent("demo-interactiva:pruebalo")}
              >
                Pruébalo tú <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
