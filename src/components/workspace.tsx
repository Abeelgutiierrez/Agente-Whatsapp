"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleHelp,
  Clock3,
  HeartHandshake,
  House,
  LayoutDashboard,
  Leaf,
  Settings2,
  ShieldCheck,
  Smartphone,
  UsersRound,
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
import { WhatsAppAgent } from "./whatsapp-agent";
import { Badge, ErrorBox, Loading, Modal } from "./ui";
import { Monograma, Producto, SelloCasa } from "./marca";
export type Section = "today" | "agenda" | "clients" | "insights" | "settings";
const navigation = [
  { id: "today", label: "Hoy", icon: House },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "clients", label: "Clientes", icon: UsersRound },
  { id: "insights", label: "Cómo va el negocio", icon: ChartNoAxesCombined },
] as const;
// Cuánto dura el resaltado de lo nuevo en la vista negocio.
const FLASH_MS = 12000;
type Snapshot = { bookings: Map<string, string>; clients: Set<string> };
const signature = (b: Booking) =>
  `${b.version}|${b.status}|${b.start}|${b.professionalId}`;
const takeSnapshot = (s: State): Snapshot => ({
  bookings: new Map(s.bookings.map((b) => [b.id, signature(b)])),
  clients: new Set(s.clients.map((c) => c.id)),
});
export function Workspace() {
  const [view, setView] = useState<"business" | "client" | "choose" | null>(
    null,
  );
  const [section, setSection] = useState<Section>("today");
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [newBooking, setNewBooking] = useState(false);
  const [toast, setToast] = useState("");
  const [help, setHelp] = useState(false);
  // Demo en directo: QR para que el comerciante reserve desde su propio móvil.
  const [phoneDemo, setPhoneDemo] = useState(false);
  const [phoneQr, setPhoneQr] = useState<{ url: string; svg: string; lan: boolean } | null>(null);
  useEffect(() => {
    if (!phoneDemo || phoneQr) return;
    fetch("/api/demo-qr")
      .then((r) => r.json())
      .then(setPhoneQr)
      .catch(() => {});
  }, [phoneDemo, phoneQr]);
  const [focusBooking, setFocusBooking] = useState<string | null>(null);
  // Reservas de WhatsApp que han entrado mientras la demo está abierta.
  const [recentWhatsApp, setRecentWhatsApp] = useState<string[]>([]);
  // Elementos recién llegados o cambiados: se resaltan unos segundos.
  const [flash, setFlash] = useState<Record<string, FlashKind>>({});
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
        if (before) {
          for (const b of data.bookings) {
            const old = before.bookings.get(b.id);
            if (old === undefined) changed[b.id] = "new";
            else if (old !== signature(b)) changed[b.id] = "changed";
          }
          for (const c of data.clients)
            if (!before.clients.has(c.id)) changed[c.id] = "new";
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
        // Aviso en vivo cuando entra una reserva nueva del cliente (WhatsApp o web),
        // también si la hace el comerciante desde su móvil durante la demo.
        const fresh = before
          ? data.bookings.filter(
              (b) =>
                !before.bookings.has(b.id) &&
                (b.source === "WhatsApp" || b.source === "web"),
            )
          : [];
        const last = fresh.at(-1);
        const freshWhatsApp = fresh.filter((b) => b.source === "WhatsApp");
        if (freshWhatsApp.length)
          setRecentWhatsApp((ids) => [
            ...ids,
            ...freshWhatsApp.map((b) => b.id).filter((id) => !ids.includes(id)),
          ]);
        if (last) {
          const person = data.clients.find((c) => c.id === last.clientId);
          setToast(
            `Nueva reserva por ${last.source === "web" ? "la web" : "WhatsApp"}: ${person?.name || "cliente"} · ${last.serviceName} · ${dateLabel(last.start, "EEEE d")} a las ${timeLabel(last.start)}`,
          );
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
    // /demo sin vista muestra primero la elección (cliente o negocio).
    const vista = new URLSearchParams(window.location.search).get("vista");
    setView(
      vista === "cliente"
        ? "client"
        : vista === "negocio"
          ? "business"
          : "choose",
    );
    api<PublicConfig>("config")
      .then(setConfig)
      .catch((e) => setError(e.message));
    // Foto inicial de la agenda para detectar después las reservas nuevas.
    api<State>("business?revision=-1")
      .then((data) => {
        snapshot.current ??= takeSnapshot(data);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (view !== "business") return;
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
  }, [view, refresh]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 7000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [section, view]);
  function switchView(next: "business" | "client") {
    setView(next);
    window.history.replaceState(
      null,
      "",
      next === "client" ? "/demo?vista=cliente" : "/demo?vista=negocio",
    );
  }
  if (view === "choose") return <DemoChooser onPick={switchView} />;
  if (!config || !view)
    return (
      <>
        <ErrorBox error={error} />
        <Loading />
      </>
    );
  const business = config.business;
  return (
    <div
      className={`app-shell ${view === "client" ? "client-shell" : ""}`}
      // El color de la clínica solo en lo que ve su cliente; el panel lleva la marca común.
      style={
        view === "client"
          ? ({ "--brand": business.primaryColor } as React.CSSProperties)
          : undefined
      }
    >
      {view === "business" && (
        <aside className="sidebar">
          <Link
            className="sidebar-product"
            href="/demo?vista=negocio"
            aria-label="Reservas, inicio"
          >
            <Producto sub="Panel del negocio" />
          </Link>
          <div
            className="brand"
            style={{ "--clinic": business.primaryColor } as React.CSSProperties}
          >
            <span className="clinic-dot" aria-hidden="true">
              {business.name
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div>
              <strong>{business.name}</strong>
              <small>Tu negocio</small>
            </div>
          </div>
          <nav aria-label="Navegación del negocio">
            {navigation.map((item) => (
              <button
                key={item.id}
                className={section === item.id ? "active" : ""}
                onClick={() => setSection(item.id)}
              >
                <item.icon size={19} />
                <span>{item.label}</span>
                {item.id === "today" && <span className="nav-dot" />}
              </button>
            ))}
          </nav>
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
            <button className="sidebar-setting" onClick={() => setHelp(true)}>
              <CircleHelp size={18} />
              Ayuda con la demo
            </button>
            <div className="profile">
              <span className="avatar">A</span>
              <div>
                <strong>Equipo de recepción</strong>
                <small>Recepción</small>
              </div>
              <span className="online-dot" />
            </div>
            <div className="sidebar-seal">
              <Monograma className="sello-mono" title="ΛИΛ" />
            </div>
          </div>
        </aside>
      )}
      <div className="main-shell">
        <header className="topbar">
          {view === "business" ? (
            <div className="breadcrumb">
              Mi clínica
              <ChevronRight size={13} />
              <strong>
                {section === "settings"
                  ? "Configuración"
                  : navigation.find((n) => n.id === section)?.label}
              </strong>
            </div>
          ) : (
            <a className="brand client-brand" href="/demo?vista=cliente">
              <div className="brand-symbol">
                <Leaf size={22} />
              </div>
              <strong>{business.name}</strong>
            </a>
          )}
          <div className="topbar-right">
            {view === "business" && (
              <button
                className="phone-demo-button"
                aria-label="Enséñalo en su móvil"
                title="Enséñalo en su móvil"
                onClick={() => setPhoneDemo(true)}
              >
                <Smartphone size={16} aria-hidden />
                <span className="phone-demo-label">Enséñalo en su móvil</span>
              </button>
            )}
            <div
              className="view-switch"
              role="group"
              aria-label="Cambiar experiencia"
            >
              <button
                className={view === "client" ? "selected" : ""}
                aria-pressed={view === "client"}
                aria-label="Vista cliente"
                onClick={() => switchView("client")}
              >
                <Smartphone size={17} aria-hidden />
                <span>
                  Vista cliente
                  <small>Así reserva tu cliente</small>
                </span>
              </button>
              <button
                className={view === "business" ? "selected" : ""}
                aria-pressed={view === "business"}
                aria-label="Vista negocio"
                onClick={() => switchView("business")}
              >
                <LayoutDashboard size={17} aria-hidden />
                <span>
                  Vista negocio
                  <small>Así gestionas tu agenda</small>
                </span>
              </button>
            </div>
            <Link className="demo-exit" href="/" aria-label="Volver a la web">
              <Monograma />
            </Link>
          </div>
        </header>
        <div className="demo-date">
          <Clock3 size={12} />
          <span>
            Fecha de demo: {dateLabel(config.meta.now, "EEEE d MMM yyyy")} ·{" "}
            {timeLabel(config.meta.now)}
          </span>
          <span className="demo-date-note">
            Datos ficticios · mensajes simulados
          </span>
        </div>
        {view === "client" ? (
          <PatientExperience
            config={config}
            onSeeBusiness={(b) => {
              setFocusBooking(b.id);
              setRecentWhatsApp((ids) =>
                ids.includes(b.id) ? ids : [...ids, b.id],
              );
              setSection("today");
              switchView("business");
            }}
          />
        ) : (
          <main id="main-content" className="business-main">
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
                focusBooking={focusBooking}
                recentWhatsApp={recentWhatsApp}
                flash={flash}
                onFocusHandled={() => setFocusBooking(null)}
              />
            )}
          </main>
        )}
        <footer className="app-footer">
          <SelloCasa />
          <span className="app-footer-note">
            {business.name} es un negocio ficticio
          </span>
          <Link href="/">Volver a la web</Link>
        </footer>
      </div>
      <Modal
        open={newBooking}
        onClose={() => setNewBooking(false)}
        title="Nueva cita"
        description="Para una reserva por teléfono o en la clínica."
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
      <Modal
        open={help}
        onClose={() => setHelp(false)}
        title="Un recorrido de 5–7 minutos"
        description="Todo funciona con datos ficticios y se conserva al recargar."
      >
        <ol className="help-steps">
          <li>
            Pulsa «Enséñalo en su móvil»: el comerciante escanea el QR y
            reserva desde su teléfono mientras mira la agenda aquí.
          </li>
          <li>Abre Vista cliente y enseña el mensaje de WhatsApp.</li>
          <li>Reserva Fisioterapia en el primer hueco disponible.</li>
          <li>Vuelve a Vista negocio: la nueva cita aparece en la agenda.</li>
          <li>Abre la cita, reprograma y consulta su historial.</li>
          <li>Visita Clientes y Cómo va el negocio.</li>
          <li>Exporta las citas filtradas para Excel.</li>
        </ol>
        <div className="info-box">
          La fecha está fijada para enseñar siempre un día con actividad. Puedes
          recuperar los datos desde Configuración.
        </div>
      </Modal>
      <Modal
        open={phoneDemo}
        onClose={() => setPhoneDemo(false)}
        title="Que reserve desde su móvil"
        description="Escanea el código con el móvil del comerciante. Su reserva aparecerá en esta agenda en unos segundos."
      >
        <div className="phone-demo">
          {phoneQr ? (
            <div
              className="phone-demo-qr"
              // SVG generado en nuestro servidor por la librería qrcode a partir de nuestra URL.
              dangerouslySetInnerHTML={{ __html: phoneQr.svg }}
            />
          ) : (
            <div className="phone-demo-qr" aria-busy="true" />
          )}
          <ol className="help-steps">
            <li>Escanea el código con la cámara del móvil.</li>
            <li>Reserva una cita o escribe por WhatsApp.</li>
            <li>Cierra esta ventana y mira cómo aparece en la agenda de hoy.</li>
          </ol>
          {phoneQr && (
            <div className="info-box">
              <span className="phone-demo-url">{phoneQr.url}</span>
              {phoneQr.lan &&
                " · El móvil tiene que estar en la misma Wi-Fi que este ordenador."}
            </div>
          )}
        </div>
      </Modal>
      {toast && (
        <div className="toast" role="status">
          <ShieldCheck size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
function PatientExperience({
  config,
  onSeeBusiness,
}: {
  config: PublicConfig;
  onSeeBusiness: (booking: PublicBooking) => void;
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
        <div className="welcome-layout">
          <section className="welcome-intro">
            <div className="welcome-eyebrow">
              <span />
              CERCA DE TI, TAMBIÉN ONLINE
            </div>
            <h1>
              Tu bienestar <br />
              empieza con <br />
              <em>
                un momento
                <br className="desktop-only" /> para ti.
              </em>
            </h1>
            <p>
              Reserva tu próxima visita en menos de un minuto. Sin llamadas, sin
              esperas. A tu ritmo.
            </p>
            <div className="welcome-trust">
              <div>
                <ShieldCheck size={19} />
                <span>
                  Confirmación
                  <br />
                  <strong>al instante</strong>
                </span>
              </div>
              <div>
                <HeartHandshake size={19} />
                <span>
                  El equipo de siempre,
                  <br />
                  <strong>más cerca</strong>
                </span>
              </div>
            </div>
            <div className="welcome-decoration" aria-hidden="true">
              <Leaf size={135} strokeWidth={0.55} />
              <span />
            </div>
          </section>
          <WhatsAppAgent
            config={config}
            onManage={() => {
              setManage(true);
              setError("");
            }}
            onContact={() => setContact(true)}
            onForm={() => setMode("book")}
            onBooked={(b) => {
              setCode(b.code);
              setPhone(b.phone);
            }}
            onSeeBusiness={onSeeBusiness}
          />
        </div>
      )}
      {(mode === "book" || mode === "edit") && (
        <BookingFlow
          config={config}
          editing={mode === "edit" && booking ? booking : undefined}
          onExit={() => setMode(booking ? "done" : "welcome")}
          onComplete={complete}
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
                  con la clínica.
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
                          "Para cambiar una cita tan próxima, habla con la clínica.",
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
              Hablar con la clínica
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

// Pantalla de elección: la demo tiene dos caras y se puede cambiar desde arriba.
function DemoChooser({
  onPick,
}: {
  onPick: (view: "business" | "client") => void;
}) {
  return (
    <div className="chooser">
      <header className="chooser-top">
        <Link href="/" aria-label="Volver a la web">
          <Monograma className="chooser-mono" title="ΛИΛ" />
        </Link>
        <Producto />
      </header>
      <main className="chooser-main">
        <p className="chooser-kicker">Paso 2 de 2 · Pruébalo tú</p>
        <h1>¿Cómo quieres verlo?</h1>
        <p className="chooser-lead">
          La demo tiene dos caras. Elige una: podrás cambiar a la otra cuando
          quieras desde arriba.
        </p>
        <div className="chooser-grid">
          <button className="chooser-card" onClick={() => onPick("client")}>
            <span className="chooser-icon">
              <Smartphone size={26} aria-hidden />
            </span>
            <span className="chooser-tag">Vista cliente</span>
            <strong>Soy cliente</strong>
            <span className="chooser-text">
              Reserva una cita desde el móvil o por WhatsApp, como lo haría
              cualquiera de tus clientes.
            </span>
            <span className="chooser-go">
              Reservar una cita <ArrowRight size={16} aria-hidden />
            </span>
          </button>
          <button className="chooser-card" onClick={() => onPick("business")}>
            <span className="chooser-icon">
              <LayoutDashboard size={26} aria-hidden />
            </span>
            <span className="chooser-tag">Vista negocio</span>
            <strong>Soy el negocio</strong>
            <span className="chooser-text">
              Gestiona la agenda, los clientes y los horarios desde el panel, y
              mira cómo va el negocio.
            </span>
            <span className="chooser-go">
              Abrir el panel <ArrowRight size={16} aria-hidden />
            </span>
          </button>
        </div>
        <p className="chooser-tip">
          Consejo: reserva primero como cliente y después abre la vista negocio
          para ver cómo llega la cita al momento.
        </p>
      </main>
    </div>
  );
}
