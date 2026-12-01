"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  Clock3,
  Columns2,
  House,
  LayoutDashboard,
  MessagesSquare,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Smartphone,
  UsersRound,
  X,
} from "lucide-react";
import type {
  PublicConfig,
  PublicBooking,
  State,
  Booking,
} from "@/domain/types";
import { dateLabel, timeLabel, money } from "@/domain/time";
import { api } from "@/lib/http";
import { BookingFlow, Confirmation } from "./booking-flow";
import { Business, type FlashKind } from "./business";
import { WhatsAppAgent, type AgentProgress } from "./whatsapp-agent";
import { WhatsAppIcon } from "./whatsapp-icon";
import { Onboarding } from "./onboarding";
import { SECTOR_PRESETS } from "@/domain/sectors";
import type { Sector } from "@/domain/types";
import { whatsappUrl } from "@/config/site";
import { trackEvent } from "@/lib/track";
import { AnaxLogo, AnaxMark } from "./brand";
import { Badge, ErrorBox, Loading, Modal } from "./ui";
export type Section =
  "today" | "agenda" | "conversations" | "clients" | "insights" | "settings";
const navigation = [
  { id: "today", label: "Hoy", icon: House },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "conversations", label: "Conversaciones", icon: MessagesSquare },
  { id: "clients", label: "Clientes", icon: UsersRound },
  { id: "insights", label: "Informes", icon: ChartNoAxesCombined },
] as const;
// Cuánto dura el resaltado de lo nuevo en la vista negocio.
const FLASH_MS = 12000;
type Snapshot = {
  bookings: Map<string, string>;
  clients: Set<string>;
  conversations: Map<string, number>;
};
const signature = (b: Booking) =>
  `${b.version}|${b.status}|${b.start}|${b.professionalId}`;
const takeSnapshot = (s: State): Snapshot => ({
  bookings: new Map(s.bookings.map((b) => [b.id, signature(b)])),
  clients: new Set(s.clients.map((c) => c.id)),
  conversations: new Map(
    (s.conversations || []).map((c) => [c.id, c.messages.length]),
  ),
});
type View = "dual" | "client" | "business";
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WIDE_QUERY = "(min-width: 1100px)";
const viewParam: Record<View, string> = {
  dual: "doble",
  client: "cliente",
  business: "negocio",
};
// Marcas de una sola vez por sesión del navegador.
const once = {
  get: (key: string) => {
    try {
      return sessionStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  },
  set: (key: string) => {
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
  },
};
const COACH_KEY = "ana-demo-coach";
const CTA_KEY = "ana-demo-cta";
const PUSH_MS = 6000;
const CTA_DELAY_MS = 4000;

export function Workspace() {
  const [view, setView] = useState<View | null>(null);
  const [wide, setWide] = useState(true);
  const [section, setSection] = useState<Section>("today");
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [newBooking, setNewBooking] = useState(false);
  const [toast, setToastState] = useState<{
    text: string;
    undo?: () => void;
  } | null>(null);
  const setToast = useCallback(
    (text: string, undo?: () => void) =>
      setToastState(text ? { text, undo } : null),
    [],
  );
  // Reservas de WhatsApp que han entrado mientras la demo está abierta.
  const [recentWhatsApp, setRecentWhatsApp] = useState<string[]>([]);
  // Elementos recién llegados o cambiados: se resaltan unos segundos.
  const [flash, setFlash] = useState<Record<string, FlashKind>>({});
  // Momento "wow": notificación, coachmark y llamada a la acción.
  const [push, setPush] = useState<{ booking: Booking; client: string } | null>(
    null,
  );
  const [coach, setCoach] = useState<string | null>(null);
  const [cta, setCta] = useState(false);
  const [sheet, setSheet] = useState<PublicBooking | null>(null);
  const [progress, setProgress] = useState<AgentProgress>(0);
  const [onboarding, setOnboarding] = useState(false);
  const [startSector, setStartSector] = useState<Sector>("clinica");
  const revision = useRef(-1);
  const snapshot = useRef<Snapshot | null>(null);
  const refresh = useCallback(async (force = false) => {
    try {
      const data = await api<State & { unchanged?: boolean }>(
        `business?revision=${force ? -1 : revision.current}`,
      );
      if (!data.unchanged) {
        const before = snapshot.current;
        snapshot.current = takeSnapshot(data);
        const changed: Record<string, FlashKind> = {};
        // Cargar o vaciar los datos de ejemplo no es «algo nuevo»: sin avisos.
        const bulk =
          before && Math.abs(data.bookings.length - before.bookings.size) > 20;
        if (before && !bulk) {
          for (const b of data.bookings) {
            const old = before.bookings.get(b.id);
            if (old === undefined) changed[b.id] = "new";
            else if (old !== signature(b)) changed[b.id] = "changed";
          }
          for (const c of data.clients)
            if (!before.clients.has(c.id)) changed[c.id] = "new";
          for (const c of data.conversations) {
            const old = before.conversations.get(c.id);
            if (old === undefined) changed[c.id] = "new";
            else if (old !== c.messages.length) changed[c.id] = "changed";
          }
        }
        const ids = Object.keys(changed);
        if (ids.length) {
          setFlash((f) => ({ ...f, ...changed }));
          setTimeout(
            () =>
              setFlash((f) =>
                Object.fromEntries(
                  Object.entries(f).filter(([id]) => !ids.includes(id)),
                ),
              ),
            FLASH_MS,
          );
        }
        // Reserva nueva por WhatsApp: notificación push simulada y coachmark.
        const fresh =
          before && !bulk
            ? data.bookings.filter(
                (b) => !before.bookings.has(b.id) && b.source === "WhatsApp",
              )
            : [];
        const last = fresh.at(-1);
        if (fresh.length)
          setRecentWhatsApp((ids) => [
            ...ids,
            ...fresh.map((b) => b.id).filter((id) => !ids.includes(id)),
          ]);
        if (last) {
          const person = data.clients.find((c) => c.id === last.clientId);
          setPush({ booking: last, client: person?.name || "Cliente" });
          setSection("today");
          if (!once.get(COACH_KEY)) {
            once.set(COACH_KEY);
            setCoach(last.id);
            trackEvent("demo-coachmark");
          }
        }
        revision.current = data.meta.revision;
        setState(data);
        setConfig({
          business: data.business,
          meta: data.meta,
          services: data.services.filter((s) => s.active),
          professionals: data.professionals.filter((p) => p.active),
        });
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const media = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    const params = new URLSearchParams(window.location.search);
    const vista = params.get("vista");
    const sector = params.get("sector") as Sector | null;
    if (sector && sector in SECTOR_PRESETS) setStartSector(sector);
    setView(
      vista === "cliente"
        ? "client"
        : vista === "negocio"
          ? "business"
          : vista === "doble" || media.matches
            ? "dual"
            : "client",
    );
    api<PublicConfig>("config")
      .then((c) => {
        setConfig(c);
        // Primera visita: pedimos el nombre del negocio antes de enseñar nada.
        // Con ?vista= en la URL (enlaces directos y pruebas) se entra sin preguntar.
        if (!c.meta.onboarded && !vista) setOnboarding(true);
      })
      .catch((e) => setError(e.message));
    // Foto inicial de la agenda para detectar después las reservas nuevas.
    api<State>("business?revision=-1")
      .then((data) => {
        snapshot.current ??= takeSnapshot(data);
      })
      .catch(() => {});
    return () => media.removeEventListener("change", update);
  }, []);
  // En pantallas estrechas la vista doble se muestra como "solo cliente".
  const shown: View | null = view === "dual" && !wide ? "client" : view;
  const withBusiness = shown === "business" || shown === "dual";
  useEffect(() => {
    if (!withBusiness) return;
    refresh(true);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 3000);
    const focus = () => refresh();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [withBusiness, refresh]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToastState(null), 7000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if (push) {
      const t = setTimeout(() => setPush(null), PUSH_MS);
      return () => clearTimeout(t);
    }
  }, [push]);
  // La llamada a la acción aparece unos segundos después del coachmark.
  useEffect(() => {
    if (!coach) return;
    const t = setTimeout(showCta, CTA_DELAY_MS);
    return () => clearTimeout(t);
  }, [coach]);
  useEffect(() => {
    if (shown !== "dual") window.scrollTo({ top: 0, behavior: "instant" });
  }, [section, shown]);
  function showCta() {
    if (!once.get(CTA_KEY)) setCta(true);
  }
  function switchView(next: View) {
    setView(next);
    setSheet(null);
    window.history.replaceState(null, "", `/demo?vista=${viewParam[next]}`);
  }
  function closeCoach() {
    setCoach(null);
    showCta();
  }
  if (config && onboarding)
    return (
      <Onboarding
        initialSector={startSector}
        onDone={async () => {
          try {
            setConfig(await api<PublicConfig>("config"));
            await refresh(true);
          } finally {
            setOnboarding(false);
          }
        }}
      />
    );
  if (!config || !shown)
    return (
      <>
        <ErrorBox error={error} />
        <Loading />
      </>
    );
  const business = config.business;
  const waiting = (state?.conversations || []).filter(
    (c) => c.status === "escalada",
  ).length;
  const businessPanel = (
    <>
      <ErrorBox error={error} />
      {!state ? (
        <Loading />
      ) : (
        <Business
          state={state}
          config={config}
          section={section}
          onSection={setSection}
          refresh={refresh}
          notify={setToast}
          newBooking={() => setNewBooking(true)}
          recentWhatsApp={recentWhatsApp}
          flash={flash}
          coach={coach}
          onCoachDone={closeCoach}
          onTryChat={() => switchView(wide ? "dual" : "client")}
        />
      )}
    </>
  );
  const patient = (
    <PatientExperience
      config={config}
      layout={shown === "dual" ? "compact" : wide ? "guide" : "mobile"}
      progress={progress}
      onProgress={setProgress}
      onBooked={(b) => {
        if (shown === "dual") refresh();
        else setSheet(b);
      }}
    />
  );
  const views: { id: View; label: string; hint: string; icon: typeof House }[] =
    [
      {
        id: "dual",
        label: "A la vez",
        hint: "Cliente y negocio",
        icon: Columns2,
      },
      {
        id: "client",
        label: "Solo cliente",
        hint: "Así reserva tu cliente",
        icon: Smartphone,
      },
      {
        id: "business",
        label: "Solo negocio",
        hint: "Así gestionas tu agenda",
        icon: LayoutDashboard,
      },
    ];
  return (
    <div
      className={`app-shell view-${shown} ${shown === "client" ? "client-shell" : ""}`}
      style={{ "--brand": business.primaryColor } as React.CSSProperties}
    >
      {shown === "business" && (
        <aside className="sidebar">
          <Link className="sidebar-anax" href="/" aria-label="ANAX Reservas">
            <AnaxLogo title="" />
            <span>Reservas</span>
          </Link>
          <Link
            className="brand sidebar-business"
            href="/demo?vista=negocio"
            aria-label={`${business.name}, inicio`}
          >
            <span className="sidebar-initials" aria-hidden>
              {business.name
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div>
              <strong>{business.name}</strong>
              <small>Tu demo · datos ficticios</small>
            </div>
          </Link>
          <SectionNav
            section={section}
            onSection={setSection}
            waiting={waiting}
          />
          <div className="sidebar-bottom">
            <button
              className={
                section === "settings"
                  ? "active sidebar-setting"
                  : "sidebar-setting"
              }
              onClick={() => setSection("settings")}
            >
              <Settings2 size={18} />
              Configuración
            </button>
          </div>
        </aside>
      )}
      <div className="main-shell">
        <header className="topbar">
          {shown === "business" ? (
            <Link className="topbar-logo" href="/" aria-label="Volver a ANAX">
              <AnaxMark size={34} />
            </Link>
          ) : null}
          {shown === "business" ? (
            <div className="breadcrumb">
              Mi negocio
              <ChevronRight size={13} />
              <strong>
                {section === "settings"
                  ? "Configuración"
                  : navigation.find((n) => n.id === section)?.label}
              </strong>
            </div>
          ) : (
            <Link className="demo-home" href="/" aria-label="Volver a ANAX">
              <AnaxMark size={40} />
              <span>
                <strong>Demo interactiva</strong>
                <small>{business.name} · demo</small>
              </span>
            </Link>
          )}
          <div className="topbar-right">
            {shown === "business" && (
              <button
                className={`icon-button topbar-settings${section === "settings" ? " active" : ""}`}
                aria-label="Ajustes"
                onClick={() => setSection("settings")}
              >
                <Settings2 size={19} />
              </button>
            )}
            <div
              className="view-switch"
              role="group"
              aria-label="Cambiar experiencia"
            >
              {views
                .filter((v) => wide || v.id !== "dual")
                .map((v) => (
                  <button
                    key={v.id}
                    className={shown === v.id ? "selected" : ""}
                    aria-pressed={shown === v.id}
                    aria-label={v.label}
                    onClick={() => switchView(v.id)}
                  >
                    <v.icon size={17} aria-hidden />
                    <span>
                      {v.label}
                      <small>{v.hint}</small>
                    </span>
                  </button>
                ))}
            </div>
            <a
              className="want-button"
              data-cta="demo-lo-quiero"
              href={whatsappUrl(
                "Hola, he probado la demo de ANAX y lo quiero para mi negocio",
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={16} /> Lo quiero
            </a>
          </div>
        </header>
        <div className="demo-date">
          <Clock3 size={12} />
          <span>
            Fecha de demo: {dateLabel(config.meta.now, "EEEE d MMM yyyy")} ·{" "}
            {timeLabel(config.meta.now)}
          </span>
          <span className="demo-date-note">
            Tu propia demo: nadie más ve tus cambios · mensajes simulados
          </span>
        </div>
        {shown === "client" && patient}
        {shown === "business" && (
          <main id="main-content" className="business-main">
            {businessPanel}
          </main>
        )}
        {shown === "dual" && (
          <div className="dual">
            <section className="dual-client" aria-label="Lo que ve tu cliente">
              <p className="dual-label">
                <Smartphone size={14} aria-hidden /> Tu cliente, en WhatsApp
              </p>
              {patient}
            </section>
            <section
              className="dual-business"
              aria-label="Lo que ve tu negocio"
            >
              <div className="dual-head">
                <p className="dual-label">
                  <LayoutDashboard size={14} aria-hidden /> Tu panel, en directo
                </p>
                <nav className="dual-tabs" aria-label="Navegación del negocio">
                  {[
                    ...navigation,
                    { id: "settings", label: "Configuración" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      className={section === item.id ? "active" : ""}
                      onClick={() => setSection(item.id as Section)}
                    >
                      {item.label}
                      {item.id === "conversations" && waiting > 0 && (
                        <span className="nav-badge">
                          {waiting}
                          <span className="sr-only"> esperan respuesta</span>
                        </span>
                      )}
                    </button>
                  ))}
                </nav>
              </div>
              <main id="main-content" className="business-main">
                {businessPanel}
              </main>
            </section>
          </div>
        )}
        {shown !== "dual" && (
          <footer className="app-footer">
            <AnaxLogo className="app-footer-logo" title="ANAX" />
            Demo de ANAX · datos de ejemplo
            <Link href="/">Volver a la web</Link>
          </footer>
        )}
      </div>
      {shown === "business" && (
        <nav className="tabbar" aria-label="Secciones del panel">
          {(
            [
              ["today", "Hoy", House],
              ["agenda", "Agenda", CalendarDays],
              ["conversations", "Chats", MessagesSquare],
              ["clients", "Clientes", UsersRound],
              ["insights", "Informes", ChartNoAxesCombined],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              className={section === id ? "active" : ""}
              aria-current={section === id ? "page" : undefined}
              onClick={() => setSection(id)}
            >
              <Icon size={20} aria-hidden />
              <span>{label}</span>
              {id === "conversations" && waiting > 0 && (
                <span className="nav-badge">
                  {waiting}
                  <span className="sr-only"> esperan respuesta</span>
                </span>
              )}
            </button>
          ))}
        </nav>
      )}
      {shown === "business" && state && section !== "settings" && (
        <button
          className="fab"
          aria-label="Nueva cita"
          onClick={() => setNewBooking(true)}
        >
          <Plus size={22} aria-hidden />
        </button>
      )}
      <Modal
        open={newBooking}
        onClose={() => setNewBooking(false)}
        title="Nueva cita"
        description="Para una reserva por teléfono o en persona."
        wide
      >
        {state && (
          <BookingFlow
            config={config}
            adminState={state}
            onExit={() => setNewBooking(false)}
            onComplete={() => {
              setNewBooking(false);
              refresh(true);
              setToast("Cita guardada en la agenda.");
            }}
          />
        )}
      </Modal>
      {push && withBusiness && (
        <div className="push" role="status" aria-live="polite">
          <span className="push-icon">
            <WhatsAppIcon size={20} />
          </span>
          <div>
            <strong>Nueva reserva por WhatsApp</strong>
            <p>
              {push.client} · {push.booking.serviceName}
            </p>
            <small>
              {capitalize(dateLabel(push.booking.start, "EEEE d"))} a las{" "}
              {timeLabel(push.booking.start)}
            </small>
          </div>
          <button
            className="push-close"
            aria-label="Cerrar notificación"
            onClick={() => setPush(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {sheet && shown === "client" && (
        <div
          className="sheet"
          role="dialog"
          aria-label="Lo que le acaba de llegar al negocio"
        >
          <p className="sheet-title">
            📲 Mira lo que le acaba de llegar al negocio
          </p>
          <div className="sheet-card">
            <span className="agent-chip">Hecha por el agente</span>
            <strong>{sheet.serviceName}</strong>
            <span>
              {capitalize(dateLabel(sheet.start, "EEEE d 'de' MMMM"))} ·{" "}
              {timeLabel(sheet.start)} · con {sheet.professionalName}
            </span>
          </div>
          <div className="sheet-actions">
            <button
              className="button primary"
              data-cta="demo-abrir-panel"
              onClick={() => {
                setSheet(null);
                setSection("today");
                switchView("business");
              }}
            >
              Abrir el panel
              <ArrowRight size={16} />
            </button>
            <button className="button secondary" onClick={() => setSheet(null)}>
              Seguir en el chat
            </button>
          </div>
        </div>
      )}
      {cta && (
        <aside className="demo-cta" aria-label="¿Lo quieres así en tu negocio?">
          <div>
            <strong>¿Lo quieres así en tu negocio?</strong>
            <p>Te lo dejamos montado con tus servicios y horarios.</p>
          </div>
          <div className="demo-cta-actions">
            <a
              className="button primary"
              data-cta="demo-final"
              href={whatsappUrl(
                "Hola, he probado la demo de ANAX y quiero que me lo montéis en mi negocio",
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={16} /> Escríbenos por WhatsApp
            </a>
            <button
              className="button secondary"
              onClick={() => {
                once.set(CTA_KEY);
                setCta(false);
              }}
            >
              Seguir probando
            </button>
          </div>
        </aside>
      )}
      {toast && (
        <div className="toast" role="status">
          <ShieldCheck size={18} />
          {toast.text}
          {toast.undo && (
            <button
              className="toast-undo"
              onClick={() => {
                const undo = toast.undo!;
                setToastState(null);
                undo();
              }}
            >
              Deshacer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function SectionNav({
  section,
  onSection,
  waiting,
}: {
  section: Section;
  onSection: (s: Section) => void;
  waiting: number;
}) {
  return (
    <nav aria-label="Navegación del negocio">
      {navigation.map((item) => (
        <button
          key={item.id}
          aria-label={item.label}
          className={section === item.id ? "active" : ""}
          onClick={() => onSection(item.id)}
        >
          <item.icon size={19} />
          <span>{item.label}</span>
          {item.id === "conversations" && waiting > 0 && (
            <span className="nav-badge">
              {waiting}
              <span className="sr-only"> esperan respuesta</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
const guideSteps = (name: string) => [
  `Eres cliente de ${name}`,
  "Reserva una cita por WhatsApp",
  "Mira cómo le llega al negocio",
];
function GuideProgress({
  progress,
  name,
}: {
  progress: AgentProgress;
  name: string;
}) {
  return (
    <ol className="guide-progress" aria-label="Progreso de la demo">
      {guideSteps(name).map((label, i) => (
        <li
          key={label}
          className={i < progress ? "done" : i === progress ? "active" : ""}
          aria-current={i === progress ? "step" : undefined}
        >
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}
function PatientExperience({
  config,
  layout,
  progress,
  onProgress,
  onBooked,
}: {
  config: PublicConfig;
  /** guide: guía + chat (escritorio), mobile: chat a pantalla completa,
   *  compact: solo el chat (vista doble). */
  layout: "guide" | "mobile" | "compact";
  progress: AgentProgress;
  onProgress: (p: AgentProgress) => void;
  onBooked: (booking: PublicBooking) => void;
}) {
  const [mode, setMode] = useState<"welcome" | "book" | "done" | "edit">(
    "welcome",
  );
  const [booking, setBooking] = useState<PublicBooking | null>(null);
  const [manage, setManage] = useState(false);
  const [contact, setContact] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Cambiar la clave vuelve a montar el chat: conversación nueva desde cero.
  const [chat, setChat] = useState(0);
  function complete(result: PublicBooking | Booking) {
    const b = result as PublicBooking;
    setBooking(b);
    setCode(b.code);
    setPhone(b.phone);
    setMode("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function lookup() {
    setBusy(true);
    setError("");
    try {
      setBooking(
        await api<PublicBooking>("manage", { code, phone, action: "lookup" }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function cancelBooking() {
    if (!booking) return;
    setBusy(true);
    setError("");
    try {
      const b = await api<PublicBooking>("manage", {
        code: booking.code,
        phone: booking.phone,
        action: "cancel",
        change: { version: booking.version },
      });
      setBooking(b);
      setCancel(false);
      setManage(false);
      setMode("done");
    } catch (e) {
      setError((e as Error).message);
      setCancel(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className={`patient-main ${mode !== "welcome" ? "patient-narrow" : ""}`}
    >
      {mode === "welcome" && (
        <div className={`welcome-layout layout-${layout}`}>
          {layout === "guide" && (
            <section className="guide">
              <p className="guide-kicker">Demo interactiva · 1 minuto</p>
              <h1>Ponte en el lugar de tu cliente</h1>
              <ol className="guide-steps">
                {guideSteps(config.business.name).map((label, i) => (
                  <li
                    key={label}
                    className={
                      i < progress ? "done" : i === progress ? "active" : ""
                    }
                  >
                    <span className="guide-dot" aria-hidden>
                      {i < progress ? <Check size={14} /> : i + 1}
                    </span>
                    <span>
                      {label}
                      <small>
                        {i < progress
                          ? "Hecho"
                          : i === progress
                            ? "Ahora"
                            : "Pendiente"}
                      </small>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="guide-tip">
                Usa los botones del chat: en 6 toques tienes la cita reservada.
              </p>
            </section>
          )}
          {layout === "mobile" && (
            <div className="guide-mobile">
              <p className="guide-kicker">Demo interactiva · 1 minuto</p>
              <strong>Ponte en el lugar de tu cliente</strong>
            </div>
          )}
          <div className="chat-column">
            <GuideProgress progress={progress} name={config.business.name} />
            <WhatsAppAgent
              key={chat}
              config={config}
              onManage={() => {
                setManage(true);
                setError("");
              }}
              onContact={() => setContact(true)}
              onForm={() => setMode("book")}
              onProgress={onProgress}
              onBooked={(b) => {
                setCode(b.code);
                setPhone(b.phone);
                onBooked(b);
              }}
            />
            {layout !== "mobile" && (
              <button
                type="button"
                className="chat-restart"
                onClick={() => {
                  setChat((n) => n + 1);
                  onProgress(0);
                }}
              >
                <RotateCcw size={15} aria-hidden /> Empezar de nuevo
              </button>
            )}
          </div>
        </div>
      )}
      {(mode === "book" || mode === "edit") && (
        <BookingFlow
          config={config}
          editing={mode === "edit" && booking ? booking : undefined}
          onExit={() => setMode(booking ? "done" : "welcome")}
          onComplete={(r) => {
            complete(r);
            // Solo las reservas nuevas muestran la hoja "mira lo que le ha llegado".
            if (mode === "book") onBooked(r as PublicBooking);
          }}
        />
      )}
      {mode === "done" && booking && (
        <Confirmation
          booking={booking}
          config={config}
          onContact={() => setContact(true)}
          onManage={() => {
            setManage(true);
            setError("");
          }}
          onHome={() => {
            setMode("welcome");
            setBooking(null);
          }}
        />
      )}
      <Modal
        open={manage}
        onClose={() => setManage(false)}
        title="Tu cita, a mano"
        description="Introduce el localizador y el teléfono que usaste al reservar."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup();
          }}
        >
          <div className="form-row">
            <label className="field">
              Localizador
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setBooking(null);
                }}
                placeholder="AR-…"
                required
              />
            </label>
            <label className="field">
              Teléfono
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setBooking(null);
                }}
                required
              />
            </label>
          </div>
          <button className="button secondary" disabled={busy}>
            Consultar cita
          </button>
        </form>
        <ErrorBox error={error} />
        {booking && (
          <div className="manage-result">
            <h3>{booking.serviceName}</h3>
            <p>
              {dateLabel(booking.start)} · {timeLabel(booking.start)}
            </p>
            <p>
              Con {booking.professionalName} · {money(booking.price)}
            </p>
            <Badge status={booking.status} />
            {["confirmada", "pendiente"].includes(booking.status) && (
              <>
                <p className="policy">
                  Puedes cambiar o cancelar hasta{" "}
                  {config.business.cancellationHours} h antes. Después, habla
                  con nosotros.
                </p>
                <div className="button-row">
                  <button
                    className="button secondary"
                    onClick={() => {
                      if (
                        (Date.parse(booking.start) -
                          Date.parse(config.meta.now)) /
                          3600000 <
                        config.business.cancellationHours
                      ) {
                        setError(
                          "Para cambiar una cita tan próxima, habla con nosotros.",
                        );
                        return;
                      }
                      setManage(false);
                      setMode("edit");
                    }}
                  >
                    Cambiar cita
                  </button>
                  <button
                    className="button danger"
                    onClick={() => setCancel(true)}
                  >
                    Cancelar cita
                  </button>
                </div>
              </>
            )}
            <button
              className="text-link"
              onClick={() => {
                setManage(false);
                setContact(true);
              }}
            >
              Hablar con el negocio
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </Modal>
      <Modal
        open={cancel}
        onClose={() => setCancel(false)}
        title="¿Cancelar esta cita?"
        description="El hueco quedará disponible para otra persona."
      >
        <p>
          {booking?.serviceName} · {booking && dateLabel(booking.start)} ·{" "}
          {booking && timeLabel(booking.start)}
        </p>
        <div className="button-row">
          <button className="button secondary" onClick={() => setCancel(false)}>
            Conservar mi cita
          </button>
          <button
            className="button danger"
            disabled={busy}
            onClick={cancelBooking}
          >
            Sí, cancelar cita
          </button>
        </div>
      </Modal>
      <Modal
        open={contact}
        onClose={() => setContact(false)}
        title="Hablemos"
        description="WhatsApp simulado · no se enviará ningún mensaje."
      >
        <div className="chat-bubble">
          Hola 👋 Estamos aquí para ayudarte con tu cita o para orientarte sobre
          nuestros servicios.
        </div>
        <p>{config.business.address}</p>
        <p className="quiet">
          Lunes a viernes, mañana y tarde. Sábados por la mañana.
        </p>
        <button
          className="button primary"
          onClick={() => {
            setContact(false);
            setMode("book");
          }}
        >
          Buscar una cita
          <ArrowRight size={16} />
        </button>
      </Modal>
    </main>
  );
}
