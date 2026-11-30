"use client";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  History,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import type {
  State,
  PublicConfig,
  Booking,
  Client,
  Filters,
  Status,
} from "@/domain/types";
import { statuses } from "@/domain/types";
import {
  dateLabel,
  dayKey,
  money,
  nextDay,
  timeLabel,
  weekStart,
  daysBetween,
} from "@/domain/time";
import {
  clientSummary,
  filteredBookings,
  metrics,
  upcomingGaps,
  recommendations,
  type Recommendation,
} from "@/domain/insights";
import { exportTable, csv, tsv } from "@/domain/export";
import { api, copy, download } from "@/lib/http";
import {
  Badge,
  Empty,
  ErrorBox,
  Metric,
  Modal,
  PageTitle,
  TextLink,
} from "./ui";
import { BookingFlow, type Editing } from "./booking-flow";
import { Settings } from "./settings";
import type { Section } from "./workspace";
// Ids (citas y clientes) recién llegados o cambiados: se pintan de otro color
// durante unos segundos para que se vea en directo qué ha cambiado.
type FlashKind = "new" | "changed";
const FlashContext = createContext<Map<string, FlashKind>>(new Map());
/** Animación de entrada (sin etiqueta "Nuevo" superpuesta). */
const enterClass = (kind?: FlashKind | false) =>
  kind ? (kind === "new" ? " is-new" : " is-changed") : "";
const flashClass = (kind?: FlashKind | false) =>
  kind ? (kind === "new" ? " flash" : " flash flash-changed") : "";
type Props = {
  state: State;
  config: PublicConfig;
  section: Section;
  onSection: (s: Section) => void;
  refresh: (force?: boolean) => Promise<void>;
  notify: (text: string) => void;
  newBooking: () => void;
  focusBooking?: string | null;
  onFocusHandled?: () => void;
  recentWhatsApp?: string[];
  flash?: Record<string, FlashKind>;
  /** Reserva señalada por el coachmark del momento "wow". */
  coach?: string | null;
  onCoachDone?: () => void;
};
export type { FlashKind };
export function Business({
  state,
  config,
  section,
  onSection,
  refresh,
  notify,
  newBooking,
  focusBooking,
  onFocusHandled,
  recentWhatsApp = [],
  flash = {},
  coach = null,
  onCoachDone,
}: Props) {
  const flashSet = useMemo(
    () => new Map(Object.entries(flash) as [string, FlashKind][]),
    [flash],
  );
  const today = dayKey(state.meta.now);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingSnapshot, setEditingSnapshot] = useState<Editing | null>(null);
  const [exportKind, setExportKind] = useState<"bookings" | "clients" | null>(
    null,
  );
  const [filters, setFilters] = useState<Filters>({ from: today, to: today });
  const [inactive, setInactive] = useState(false);
  const [message, setMessage] = useState<{
    bookingId: string | null;
    clientId: string | null;
    text: string;
    name: string;
  } | null>(null);
  const selected = state.bookings.find((b) => b.id === bookingId);
  const client = state.clients.find((c) => c.id === clientId);
  // Llegada desde el WhatsApp de la vista cliente: abre la cita recién creada.
  useEffect(() => {
    if (focusBooking && state.bookings.some((b) => b.id === focusBooking)) {
      setBookingId(focusBooking);
      onFocusHandled?.();
    }
  }, [focusBooking, state.bookings, onFocusHandled]);
  function goAgenda(date = today, serviceId = "", status = "") {
    setFilters({ from: date, to: date, serviceId, status });
    onSection("agenda");
  }
  function openMessage(b?: Booking, c?: Client) {
    const person = c || state.clients.find((c) => c.id === b?.clientId);
    if (!person) return;
    setMessage({
      bookingId: b?.id || null,
      clientId: person.id,
      name: person.name,
      text: b
        ? `Hola ${person.name.split(" ")[0]} 👋 Te escribimos de ${state.business.name} sobre tu cita de ${b.serviceName} del ${dateLabel(b.start)} a las ${timeLabel(b.start)}. Tu localizador es ${b.code}.`
        : `Hola ${person.name.split(" ")[0]}, somos el equipo de ${state.business.name}. ¿En qué podemos ayudarte?`,
    });
  }
  function recommendation(r: Recommendation) {
    if (r.target === "clients") {
      setInactive(Boolean(r.inactive));
      onSection("clients");
    } else goAgenda(r.date || today, r.serviceId);
  }
  async function act(b: Booking, status: Status) {
    try {
      await api("admin", {
        action: "change",
        data: { id: b.id, version: b.version, status },
      });
      await refresh(true);
      notify(
        status === "cancelada"
          ? "Cita cancelada. El hueco vuelve a estar disponible."
          : "Estado de la cita actualizado.",
      );
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <FlashContext.Provider value={flashSet}>
      {section === "today" && (
        <Today
          state={state}
          openBooking={setBookingId}
          goAgenda={goAgenda}
          goInsights={() => onSection("insights")}
          newBooking={newBooking}
          onMessage={openMessage}
          act={act}
          recentWhatsApp={recentWhatsApp}
          coach={coach}
          onCoachDone={onCoachDone}
        />
      )}
      {section === "agenda" && (
        <Agenda
          state={state}
          filters={filters}
          setFilters={setFilters}
          openBooking={setBookingId}
          newBooking={newBooking}
          onExport={() => setExportKind("bookings")}
        />
      )}
      {section === "clients" && (
        <Clients
          state={state}
          inactive={inactive}
          setInactive={setInactive}
          openClient={setClientId}
          onExport={() => {
            setFilters({ from: nextDay(today, -84), to: nextDay(today, 60) });
            setExportKind("clients");
          }}
          notify={notify}
        />
      )}
      {section === "insights" && (
        <Insights state={state} onRecommendation={recommendation} />
      )}
      {section === "settings" && (
        <Settings state={state} refresh={refresh} notify={notify} />
      )}
      <Modal
        open={Boolean(selected) && !editing}
        onClose={() => setBookingId(null)}
        title="Detalle de la cita"
        description={
          selected ? `${selected.code} · Reserva por ${selected.source}` : ""
        }
        wide
      >
        {selected && (
          <BookingDetails
            key={selected.id}
            state={state}
            booking={selected}
            refresh={refresh}
            notify={notify}
            onEdit={() => {
              setEditingSnapshot({
                ...selected,
                phone: state.clients.find((c) => c.id === selected.clientId)!
                  .phone,
              });
              setEditing(true);
            }}
            onClient={() => {
              setClientId(selected.clientId);
              setBookingId(null);
            }}
            onMessage={() => openMessage(selected)}
            act={act}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(selected) && editing}
        onClose={() => setEditing(false)}
        title="Reprogramar cita"
        description="La cita original se conserva hasta guardar una nueva hora."
        wide
      >
        {selected && editing && editingSnapshot && (
          <BookingFlow
            config={config}
            adminState={state}
            editing={editingSnapshot}
            onExit={() => setEditing(false)}
            onComplete={() => {
              setEditing(false);
              refresh(true);
              notify("Cita reprogramada. La hora anterior queda libre.");
            }}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(client)}
        onClose={() => setClientId(null)}
        title={client?.name || "Ficha de cliente"}
        description="Contexto útil para una atención más cercana."
        wide
      >
        {client && (
          <ClientDetails
            key={client.id}
            state={state}
            client={client}
            refresh={refresh}
            notify={notify}
            onMessage={() => openMessage(undefined, client)}
            openBooking={(id) => {
              setClientId(null);
              setBookingId(id);
            }}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(exportKind)}
        onClose={() => setExportKind(null)}
        title={
          exportKind === "clients" ? "Exportar clientes" : "Exportar citas"
        }
        description="Elige qué necesitas llevar a Excel. Las notas internas no se incluyen."
        wide
      >
        {exportKind && (
          <ExportDialog
            state={state}
            kind={exportKind}
            initial={filters}
            notify={notify}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(message)}
        onClose={() => setMessage(null)}
        title="Preparar WhatsApp"
        description={`Para ${message?.name || ""} · Simulación sin envío real.`}
      >
        {message && (
          <MessageComposer
            value={message.text}
            onSave={async (text) => {
              await api("admin", {
                action: "message",
                data: {
                  bookingId: message.bookingId,
                  clientId: message.clientId,
                  kind: "Mensaje de atención",
                  text,
                },
              });
              await refresh(true);
              setMessage(null);
              notify("Mensaje registrado como simulación. No se ha enviado.");
            }}
            notify={notify}
          />
        )}
      </Modal>
    </FlashContext.Provider>
  );
}
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Reserva hecha por el agente de WhatsApp durante esta demo. */
const isAgentBooking = (state: State, b: Booking) =>
  b.source === "WhatsApp" && b.createdAt === state.meta.now;
/** Número que sube con animación (sin animación si se prefiere movimiento reducido). */
function CountUp({
  value,
  format = String,
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let frame = 0;
    const began = performance.now();
    const tick = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - began) / 900);
      setShown(Math.round(start + (value - start) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="count-up">{format(shown)}</span>;
}
function Today({
  state,
  openBooking,
  goAgenda,
  goInsights,
  newBooking,
  recentWhatsApp,
  coach,
  onCoachDone,
}: {
  state: State;
  openBooking: (id: string) => void;
  goAgenda: (date?: string, serviceId?: string, status?: string) => void;
  goInsights: () => void;
  coach?: string | null;
  onCoachDone?: () => void;
  newBooking: () => void;
  onMessage: (b: Booking) => void;
  act: (b: Booking, status: Status) => Promise<void>;
  recentWhatsApp: string[];
}) {
  const today = dayKey(state.meta.now);
  const flash = useContext(FlashContext);
  const data = useMemo(() => metrics(state, today, today), [state, today]);
  const upcoming = data.all.filter(
    (b) =>
      ["confirmada", "pendiente"].includes(b.status) && b.end > state.meta.now,
  );
  const next = upcoming[0];
  const later = upcoming.slice(1, 4);
  const nextClient = state.clients.find((c) => c.id === next?.clientId);
  const pending = upcoming.filter((b) => b.status === "pendiente");
  const gaps = useMemo(
    () => upcomingGaps(state, 1).filter((g) => dayKey(g.start) === today),
    [state, today],
  );
  const cancelled = data.all.find((b) => b.status === "cancelada");
  const fromWhatsApp = recentWhatsApp
    .map((id) => state.bookings.find((b) => b.id === id))
    .filter((b): b is Booking => Boolean(b) && b!.status !== "cancelada");
  const latestWhatsApp = fromWhatsApp.at(-1);
  const latestClient = state.clients.find(
    (c) => c.id === latestWhatsApp?.clientId,
  );
  // Últimas reservas recibidas, de la más nueva a la más antigua.
  const recent = useMemo(
    () =>
      state.bookings
        .map((b, i) => ({ b, i }))
        .filter(({ b }) => b.createdAt <= state.meta.now)
        .sort((x, y) => y.b.createdAt.localeCompare(x.b.createdAt) || y.i - x.i)
        .slice(0, 6)
        .map(({ b }) => b),
    [state.bookings, state.meta.now],
  );
  const remaining = next
    ? Math.max(
        0,
        Math.round(
          (Date.parse(next.start) - Date.parse(state.meta.now)) / 60000,
        ),
      )
    : 0;
  const name = (b: Booking) =>
    state.clients.find((c) => c.id === b.clientId)?.name || "Cliente";
  // Reservas que ha hecho el agente de WhatsApp en esta demo.
  const byAgent = state.bookings.filter(
    (b) => isAgentBooking(state, b) && b.status !== "cancelada",
  );
  const agentRevenue = byAgent.reduce((sum, b) => sum + b.price, 0);
  const pro = (b: Booking) =>
    state.professionals.find((p) => p.id === b.professionalId);
  const kpis = [
    {
      label: "Citas hoy",
      value: data.all.filter((b) => b.status !== "cancelada").length,
      detail: `${data.all.filter((b) => b.status === "atendida").length} ya atendidas`,
      onClick: () => goAgenda(),
    },
    {
      label: "Por confirmar",
      value: pending.length,
      detail: pending.length ? "Revisar ahora" : "Todo confirmado",
      onClick: () => goAgenda(today, "", "pendiente"),
    },
    {
      label: "Huecos libres hoy",
      value: gaps.length,
      detail: "Para nuevas reservas",
      onClick: () => goAgenda(),
    },
    {
      label: "Ingresos previstos",
      value: money(data.revenue),
      detail: "Ver cómo va el negocio",
      onClick: goInsights,
    },
  ];
  const alerts = [
    latestWhatsApp && (
      <button
        key="wa"
        className={`alert-row whatsapp-item${flashClass(flash.get(latestWhatsApp.id))}`}
        onClick={() => openBooking(latestWhatsApp.id)}
      >
        <span className="alert-icon">
          <MessageCircle size={15} />
        </span>
        <span>
          <strong>
            {fromWhatsApp.length === 1
              ? "Nueva reserva por WhatsApp"
              : `${fromWhatsApp.length} reservas nuevas por WhatsApp`}
          </strong>
          <small>
            {latestClient?.name} · {latestWhatsApp.serviceName} ·{" "}
            {dateLabel(latestWhatsApp.start, "EEEE d")}{" "}
            {timeLabel(latestWhatsApp.start)}
          </small>
        </span>
        <ArrowUpRight size={15} />
      </button>
    ),
    pending.length > 0 && (
      <button
        key="pending"
        className="alert-row"
        onClick={() => goAgenda(today, "", "pendiente")}
      >
        <span className="alert-icon">
          <Clock3 size={15} />
        </span>
        <span>
          <strong>
            {pending.length}{" "}
            {pending.length === 1
              ? "cita por confirmar"
              : "citas por confirmar"}
          </strong>
          <small>Un mensaje lo deja todo listo.</small>
        </span>
        <ArrowUpRight size={15} />
      </button>
    ),
    cancelled && (
      <button
        key="cancel"
        className="alert-row"
        onClick={() => openBooking(cancelled.id)}
      >
        <span className="alert-icon">
          <CalendarDays size={15} />
        </span>
        <span>
          <strong>Hueco liberado a las {timeLabel(cancelled.start)}</strong>
          <small>{cancelled.serviceName} · cita cancelada</small>
        </span>
        <ArrowUpRight size={15} />
      </button>
    ),
  ].filter(Boolean);
  return (
    <div className="today">
      <PageTitle
        eyebrow={dateLabel(state.meta.now).toUpperCase()}
        title={`Buenos días, equipo de ${state.business.name}`}
        description="Tu día de un vistazo."
        action={
          <button className="button primary" onClick={newBooking}>
            <Plus size={17} />
            Nueva cita
          </button>
        }
      />
      <div className="agent-counters" aria-live="polite">
        <span className={byAgent.length ? "is-on" : ""}>
          <MessageCircle size={15} aria-hidden />
          Reservas sin coger el teléfono:{" "}
          <strong>
            <CountUp value={byAgent.length} />
          </strong>
        </span>
        <span className={byAgent.length ? "is-on" : ""}>
          Ingresos previstos:{" "}
          <strong>
            +<CountUp value={agentRevenue} format={money} />
          </strong>
        </span>
      </div>
      {latestWhatsApp && (
        <div className="just-in-wrap">
          <button
            key={latestWhatsApp.id}
            className={`just-in${enterClass(flash.get(latestWhatsApp.id))}`}
            onClick={() => openBooking(latestWhatsApp.id)}
            aria-label={`Abrir la reserva de ${latestClient?.name} hecha por el agente`}
          >
            <span className="just-in-icon" aria-hidden>
              <MessageCircle size={18} />
            </span>
            <span className="just-in-main">
              <small>Acaba de entrar por WhatsApp</small>
              <strong>
                {latestClient?.name} · {latestWhatsApp.serviceName}
              </strong>
              <span>
                {capitalize(
                  dateLabel(latestWhatsApp.start, "EEEE d 'de' MMMM"),
                )}{" "}
                · {timeLabel(latestWhatsApp.start)} ·{" "}
                {pro(latestWhatsApp)?.name}
              </span>
            </span>
            <span className="agent-chip">Hecha por el agente</span>
          </button>
          {coach === latestWhatsApp.id && (
            <div
              className="coachmark"
              role="dialog"
              aria-label="Una reserva hecha por el agente"
            >
              <p>
                <strong>Esta cita la ha gestionado el agente solo.</strong> Tú
                no has hecho nada.
              </p>
              <button className="coachmark-ok" onClick={onCoachDone}>
                Entendido
              </button>
            </div>
          )}
        </div>
      )}
      <div className="today-kpis">
        {kpis.map((k) => (
          <button key={k.label} className="kpi" onClick={k.onClick}>
            <span>{k.label}</span>
            <strong>{k.value}</strong>
            <small>
              {k.detail} <ArrowUpRight size={12} />
            </small>
          </button>
        ))}
      </div>
      <div className="today-grid">
        <section
          className={`next-card${flashClass(next && flash.get(next.id))}`}
        >
          <div className="next-card-top">
            <span>
              <span className="live-dot" />
              {remaining === 0 ? "AHORA MISMO" : "TU PRÓXIMA CITA"}
            </span>
            <span>
              {next
                ? remaining === 0
                  ? "Es la hora"
                  : `En ${remaining} min`
                : "Sin más citas"}
            </span>
          </div>
          {next && nextClient ? (
            <div className="next-person">
              <span className="next-avatar">
                {nextClient.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </span>
              <div>
                <h2>{nextClient.name}</h2>
                <p>
                  {next.serviceName} · {pro(next)?.name}
                </p>
              </div>
              <strong>
                {timeLabel(next.start)}
                <small>{next.duration} min</small>
              </strong>
            </div>
          ) : (
            <div className="next-person">
              <div>
                <h2>Todo al día</h2>
                <p>No quedan citas pendientes para hoy.</p>
              </div>
            </div>
          )}
          {later.length > 0 && (
            <ul className="next-later" aria-label="Después">
              {later.map((b) => (
                <li key={b.id}>
                  <span>{timeLabel(b.start)}</span>
                  {name(b)}
                  <small>{b.serviceName}</small>
                </li>
              ))}
            </ul>
          )}
          <div className="next-card-bottom">
            {next ? (
              <button onClick={() => openBooking(next.id)}>
                Ver cita
                <ArrowUpRight size={15} />
              </button>
            ) : (
              <span />
            )}
            <button onClick={() => goAgenda()}>
              Agenda de hoy
              <ArrowUpRight size={15} />
            </button>
          </div>
        </section>
        <section className="panel today-panel">
          <div className="panel-heading">
            <h2>Avisos</h2>
            <span className="attention-count">{alerts.length}</span>
          </div>
          <div className="alert-list">
            {alerts.length ? (
              alerts
            ) : (
              <p className="today-empty">Nada pendiente. Todo bajo control.</p>
            )}
          </div>
        </section>
        <section className="panel today-panel recent-panel">
          <div className="panel-heading">
            <h2>Últimas reservas</h2>
            <span className="live-chip">
              <span className="live-dot" /> En directo
            </span>
          </div>
          <ul className="recent-list">
            {recent.map((b) => (
              <li
                key={b.id}
                className={`${enterClass(flash.get(b.id)).trim()}${b.id === coach ? " is-coached" : ""}`}
              >
                <button
                  aria-label={`Abrir cita de ${name(b)} a las ${timeLabel(b.start)}`}
                  onClick={() => openBooking(b.id)}
                >
                  <span
                    className="recent-dot"
                    style={{ background: pro(b)?.color }}
                  />
                  <span className="recent-main">
                    <strong>{name(b)}</strong>
                    <small>
                      {b.serviceName} · {dateLabel(b.start, "EEE d MMM")}{" "}
                      {timeLabel(b.start)}
                    </small>
                  </span>
                  {isAgentBooking(state, b) ? (
                    <span className="agent-chip">Hecha por el agente</span>
                  ) : (
                    <span className="recent-source">{b.source}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
function FilterFields({
  state,
  filters,
  onChange,
  dates = true,
}: {
  state: State;
  filters: Filters;
  onChange: (f: Filters) => void;
  dates?: boolean;
}) {
  return (
    <div className="filter-fields">
      {dates && (
        <>
          <label>
            Desde
            <input
              type="date"
              value={filters.from}
              onChange={(e) => onChange({ ...filters, from: e.target.value })}
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={filters.to}
              onChange={(e) => onChange({ ...filters, to: e.target.value })}
            />
          </label>
        </>
      )}
      <label>
        Profesional
        <select
          aria-label="Profesional"
          value={filters.professionalId || ""}
          onChange={(e) =>
            onChange({ ...filters, professionalId: e.target.value })
          }
        >
          <option value="">Todo el equipo</option>
          {state.professionals.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Servicio
        <select
          aria-label="Servicio"
          value={filters.serviceId || ""}
          onChange={(e) => onChange({ ...filters, serviceId: e.target.value })}
        >
          <option value="">Todos los servicios</option>
          {state.services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Estado
        <select
          aria-label="Estado"
          value={filters.status || ""}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
        >
          <option value="">Todos los estados</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
/** true cuando la ventana cumple la media query (p. ej. móvil). */
function useMediaQuery(query: string) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatch(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return match;
}
/** Agenda en formato lista para móvil: se lee de arriba abajo, sin rejilla. */
function AgendaList({
  state,
  days,
  bookings,
  today,
  week,
  openBooking,
  onDay,
  newBooking,
}: {
  state: State;
  days: string[];
  bookings: Booking[];
  today: string;
  week: boolean;
  openBooking: (id: string) => void;
  onDay: (date: string) => void;
  newBooking: () => void;
}) {
  const flash = useContext(FlashContext);
  return (
    <div className="agenda-list">
      {days.map((date) => {
        const list = bookings
          .filter((b) => dayKey(b.start) === date)
          .sort((a, b) => a.start.localeCompare(b.start));
        return (
          <section key={date} className="agenda-list-day">
            {week && (
              <button
                className={`agenda-list-head ${date === today ? "is-today" : ""}`}
                onClick={() => onDay(date)}
                aria-label={`Ver el día ${dateLabel(date)}`}
              >
                <strong>{capitalize(dateLabel(date, "EEEE d"))}</strong>
                <small>
                  {list.filter((b) => b.status !== "cancelada").length} citas
                </small>
                <ChevronRight size={16} aria-hidden />
              </button>
            )}
            {list.length ? (
              <ul>
                {list.map((b) => {
                  const p = state.professionals.find(
                    (x) => x.id === b.professionalId,
                  );
                  const who = state.clients.find((x) => x.id === b.clientId);
                  return (
                    <li key={b.id}>
                      <button
                        className={`agenda-row ev-${b.status.replace(" ", "-")}${enterClass(flash.get(b.id))}`}
                        style={{ "--pro": p?.color } as React.CSSProperties}
                        aria-label={`Abrir cita de ${who?.name} a las ${timeLabel(b.start)}`}
                        onClick={() => openBooking(b.id)}
                      >
                        <span className="agenda-row-time">
                          <strong>{timeLabel(b.start)}</strong>
                          <small>{timeLabel(b.end)}</small>
                        </span>
                        <span className="agenda-row-main">
                          <strong>{who?.name}</strong>
                          <small>
                            {b.serviceName} · {p?.name}
                          </small>
                          {isAgentBooking(state, b) && (
                            <span className="agent-chip">
                              Hecha por el agente
                            </span>
                          )}
                        </span>
                        <Badge status={b.status} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : week ? (
              <p className="agenda-list-empty">Sin citas</p>
            ) : (
              <Empty
                title="La agenda tiene espacio"
                text="No hay citas con estos filtros. Puedes crear una nueva o elegir otro día."
                action={
                  <button className="button secondary" onClick={newBooking}>
                    Crear cita
                  </button>
                }
              />
            )}
          </section>
        );
      })}
    </div>
  );
}
type Placed = { booking: Booking; lane: number; lanes: number };
// Reparte las citas que se solapan en carriles para que no se tapen.
function placeInLanes(list: Booking[]): Placed[] {
  const sorted = [...list].sort((a, b) => a.start.localeCompare(b.start));
  const out: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = "";
  const flush = () => {
    const lanes = Math.max(1, ...group.map((p) => p.lane + 1));
    group.forEach((p) => (p.lanes = lanes));
    out.push(...group);
    group = [];
  };
  for (const b of sorted) {
    if (group.length && b.start >= groupEnd) flush();
    const used = group
      .filter((p) => p.booking.end > b.start)
      .map((p) => p.lane);
    let lane = 0;
    while (used.includes(lane)) lane++;
    group.push({ booking: b, lane, lanes: 1 });
    if (b.end > groupEnd) groupEnd = b.end;
  }
  if (group.length) flush();
  return out;
}
const toMinutes = (value: string) => {
  const [h, m] = timeLabel(value).split(":").map(Number);
  return h * 60 + m;
};
const clockMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const weekdayOf = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};
function Agenda({
  state,
  filters,
  setFilters,
  openBooking,
  newBooking,
  onExport,
}: {
  state: State;
  filters: Filters;
  setFilters: (f: Filters) => void;
  openBooking: (id: string) => void;
  newBooking: () => void;
  onExport: () => void;
}) {
  const [view, setView] = useState<"day" | "week">("day");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const mobile = useMediaQuery("(max-width: 760px)");
  const flash = useContext(FlashContext);
  const today = dayKey(state.meta.now);
  const start = view === "week" ? weekStart(filters.from) : filters.from;
  const end = view === "week" ? nextDay(start, 6) : start;
  const bookings = filteredBookings(state, {
    ...filters,
    from: start,
    to: end,
  });
  const professionals = state.professionals.filter(
    (p) =>
      p.active && (!filters.professionalId || p.id === filters.professionalId),
  );
  // Rango horario: del primer horario de apertura al último cierre.
  const opening = Math.min(
    ...state.schedules.map((s) => clockMinutes(s.startTime)),
    ...bookings.map((b) => toMinutes(b.start)),
  );
  const closing = Math.max(
    ...state.schedules.map((s) => clockMinutes(s.endTime)),
    ...bookings.map((b) => toMinutes(b.end)),
  );
  const from = Math.floor((Number.isFinite(opening) ? opening : 540) / 60) * 60;
  const to = Math.ceil((Number.isFinite(closing) ? closing : 1200) / 60) * 60;
  const span = to - from;
  const hours = Array.from({ length: span / 60 }, (_, i) => from / 60 + i);
  const pct = (m: number) => `${((m - from) / span) * 100}%`;
  const nowMinutes = toMinutes(state.meta.now);
  function shift(n: number) {
    const date = nextDay(start, n * (view === "week" ? 7 : 1));
    setFilters({
      ...filters,
      from: date,
      to: view === "week" ? nextDay(date, 6) : date,
    });
  }
  function goDay(date: string) {
    setView("day");
    setFilters({ ...filters, from: date, to: date });
  }
  // Franjas sin horario de trabajo (sombreadas en el calendario).
  function closedBands(date: string, professionalId?: string) {
    const weekday = weekdayOf(date);
    const open = state.schedules
      .filter(
        (s) =>
          s.weekday === weekday &&
          (!professionalId || s.professionalId === professionalId),
      )
      .map((s) => [clockMinutes(s.startTime), clockMinutes(s.endTime)])
      .sort((a, b) => a[0] - b[0]);
    const bands: [number, number][] = [];
    let cursor = from;
    for (const [a, b] of open) {
      if (a > cursor) bands.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < to) bands.push([cursor, to]);
    return bands;
  }
  const columns =
    view === "day"
      ? professionals.map((p) => ({
          key: p.id,
          date: start,
          professionalId: p.id as string | undefined,
          title: p.name,
          subtitle: p.role,
          color: p.color,
          list: bookings.filter((b) => b.professionalId === p.id),
        }))
      : daysBetween(start, end).map((date) => ({
          key: date,
          date,
          professionalId: filters.professionalId || undefined,
          title: dateLabel(date, "EEE d"),
          subtitle: `${bookings.filter((b) => dayKey(b.start) === date && b.status !== "cancelada").length} citas`,
          color: "",
          list: bookings.filter((b) => dayKey(b.start) === date),
        }));
  const active = bookings.filter((b) => b.status !== "cancelada").length;
  return (
    <div className="agenda-page">
      <PageTitle
        eyebrow={view === "week" ? "VISTA SEMANAL" : "VISTA DIARIA"}
        title="Tu agenda"
        description={`${active} ${active === 1 ? "cita" : "citas"} ${view === "week" ? "esta semana" : "este día"}`}
        action={
          <div className="button-row">
            <button className="button secondary" onClick={onExport}>
              <ArrowDownToLine size={16} />
              Exportar
            </button>
            <button className="button primary" onClick={newBooking}>
              <Plus size={17} />
              Nueva cita
            </button>
          </div>
        }
      />
      <div className="panel agenda-view">
        <div className="agenda-toolbar">
          <div className="date-navigation">
            <button
              className="icon-button"
              aria-label="Periodo anterior"
              onClick={() => shift(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <strong>
              {view === "week"
                ? `${dateLabel(start, "d MMM")} — ${dateLabel(end, "d MMM yyyy")}`
                : capitalize(dateLabel(start, "EEEE d 'de' MMMM"))}
            </strong>
            <button
              className="icon-button"
              aria-label="Periodo siguiente"
              onClick={() => shift(1)}
            >
              <ChevronRight size={18} />
            </button>
            <button
              className="button secondary small"
              onClick={() => setFilters({ ...filters, from: today, to: today })}
            >
              Hoy
            </button>
            <input
              aria-label="Ir a fecha"
              type="date"
              value={start}
              onChange={(e) => {
                if (e.target.value)
                  setFilters({
                    ...filters,
                    from: e.target.value,
                    to: e.target.value,
                  });
              }}
            />
          </div>
          <button
            className={`button secondary small filters-toggle ${filtersOpen ? "is-open" : ""}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            Filtros
            {(filters.professionalId || filters.serviceId || filters.status) &&
              " ·  activos"}
          </button>
          <div className={`agenda-filters ${filtersOpen ? "is-open" : ""}`}>
            <FilterFields
              state={state}
              filters={filters}
              onChange={setFilters}
              dates={false}
            />
          </div>
          <div className="segmented">
            <button
              className={view === "day" ? "selected" : ""}
              onClick={() => {
                setView("day");
                setFilters({ ...filters, to: filters.from });
              }}
            >
              Día
            </button>
            <button
              className={view === "week" ? "selected" : ""}
              onClick={() => {
                setView("week");
                setFilters({
                  ...filters,
                  from: weekStart(filters.from),
                  to: nextDay(weekStart(filters.from), 6),
                });
              }}
            >
              Semana
            </button>
          </div>
        </div>
        {mobile ? (
          <AgendaList
            state={state}
            days={daysBetween(start, end)}
            bookings={bookings}
            today={today}
            week={view === "week"}
            openBooking={openBooking}
            onDay={goDay}
            newBooking={newBooking}
          />
        ) : (
          <>
            <div className="cal-scroll">
              <div
                className={`cal cal-${view}`}
                style={{ "--cols": columns.length } as React.CSSProperties}
              >
                <div className="cal-head">
                  <span />
                  {columns.map((c) =>
                    view === "week" ? (
                      <button
                        key={c.key}
                        className={`cal-col-head ${c.date === today ? "is-today" : ""}`}
                        onClick={() => goDay(c.date)}
                        aria-label={`Ver el día ${dateLabel(c.date)}`}
                      >
                        <strong>{c.title}</strong>
                        <small>{c.subtitle}</small>
                      </button>
                    ) : (
                      <div key={c.key} className="cal-col-head">
                        <strong>
                          <i style={{ background: c.color }} />
                          {c.title}
                        </strong>
                        <small>
                          {
                            c.list.filter((b) => b.status !== "cancelada")
                              .length
                          }{" "}
                          citas
                        </small>
                      </div>
                    ),
                  )}
                </div>
                <div className="cal-body">
                  <div className="cal-hours" aria-hidden>
                    {hours.map((h) => (
                      <span key={h} style={{ top: pct(h * 60) }}>
                        {String(h).padStart(2, "0")}:00
                      </span>
                    ))}
                  </div>
                  {columns.map((c) => (
                    <div
                      key={c.key}
                      className={`cal-col ${c.date === today ? "is-today" : ""}`}
                    >
                      {hours.map((h) => (
                        <i
                          key={h}
                          className="cal-line"
                          style={{ top: pct(h * 60) }}
                        />
                      ))}
                      {closedBands(c.date, c.professionalId).map(([a, b]) => (
                        <i
                          key={a}
                          className="cal-closed"
                          style={{
                            top: pct(a),
                            height: `${((b - a) / span) * 100}%`,
                          }}
                        />
                      ))}
                      {c.date === today &&
                        nowMinutes > from &&
                        nowMinutes < to && (
                          <i
                            className="cal-now"
                            style={{ top: pct(nowMinutes) }}
                          />
                        )}
                      {placeInLanes(c.list).map(
                        ({ booking: b, lane, lanes }) => {
                          const p = state.professionals.find(
                            (p) => p.id === b.professionalId,
                          );
                          const who = state.clients.find(
                            (x) => x.id === b.clientId,
                          );
                          const top = toMinutes(b.start);
                          const height = Math.max(toMinutes(b.end) - top, 15);
                          return (
                            <button
                              key={b.id}
                              className={`cal-event ev-${b.status.replace(" ", "-")}${enterClass(flash.get(b.id))}`}
                              style={
                                {
                                  top: pct(top),
                                  height: `${(height / span) * 100}%`,
                                  left: `${(lane / lanes) * 100}%`,
                                  width: `${100 / lanes}%`,
                                  "--pro": p?.color,
                                } as React.CSSProperties
                              }
                              aria-label={`Abrir cita de ${who?.name} a las ${timeLabel(b.start)}`}
                              title={`${timeLabel(b.start)}–${timeLabel(b.end)} · ${who?.name} · ${b.serviceName} · ${p?.name} · ${b.status}`}
                              onClick={() => openBooking(b.id)}
                            >
                              <strong>
                                <time>{timeLabel(b.start)}</time> {who?.name}
                              </strong>
                              <small>
                                {b.serviceName}
                                {view === "week"
                                  ? ""
                                  : isAgentBooking(state, b)
                                    ? " · Hecha por el agente"
                                    : ` · ${b.status}`}
                              </small>
                            </button>
                          );
                        },
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="cal-legend">
              {professionals.map((p) => (
                <span key={p.id}>
                  <i style={{ background: p.color }} />
                  {p.name}
                </span>
              ))}
              <span className="cal-legend-note">
                <i className="legend-pending" /> Por confirmar
              </span>
              <span className="cal-legend-note">
                <i className="legend-cancelled" /> Cancelada
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function BookingDetails({
  state,
  booking: b,
  refresh,
  notify,
  onEdit,
  onClient,
  onMessage,
  act,
}: {
  state: State;
  booking: Booking;
  refresh: (force?: boolean) => Promise<void>;
  notify: (s: string) => void;
  onEdit: () => void;
  onClient: () => void;
  onMessage: () => void;
  act: (b: Booking, status: Status) => Promise<void>;
}) {
  const c = state.clients.find((c) => c.id === b.clientId)!;
  const [note, setNote] = useState(b.internalNote);
  const [noteVersion, setNoteVersion] = useState(b.version);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancel, setCancel] = useState(false);
  async function save() {
    setBusy(true);
    setError("");
    try {
      const saved = await api<Booking>("admin", {
        action: "change",
        data: { id: b.id, version: noteVersion, internalNote: note },
      });
      setNoteVersion(saved.version);
      await refresh(true);
      notify("Nota interna guardada.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="booking-detail-head">
        <span className="avatar large">
          {c.name
            .split(" ")
            .slice(0, 2)
            .map((n) => n[0])
            .join("")}
        </span>
        <div>
          <h2>{c.name}</h2>
          <TextLink onClick={onClient}>Abrir ficha del cliente</TextLink>
        </div>
        <Badge status={b.status} />
      </div>
      <div className="detail-facts">
        <div>
          <small>Servicio</small>
          <strong>{b.serviceName}</strong>
        </div>
        <div>
          <small>Profesional</small>
          <strong>
            {state.professionals.find((p) => p.id === b.professionalId)?.name}
          </strong>
        </div>
        <div>
          <small>Día y hora</small>
          <strong>
            {dateLabel(b.start, "dd MMM yyyy")} · {timeLabel(b.start)}
          </strong>
        </div>
        <div>
          <small>Duración y precio acordados</small>
          <strong>
            {b.duration} min · {money(b.price)}
          </strong>
        </div>
      </div>
      <div className="contact-line">
        <Phone size={15} />
        <span>{c.phone}</span>
        <button
          className="text-link"
          onClick={() =>
            copy(c.phone)
              .then(() => notify("Teléfono copiado."))
              .catch((e) => setError(e.message))
          }
        >
          <Copy size={13} />
          Copiar teléfono
        </button>
        <button className="text-link" onClick={onMessage}>
          <MessageCircle size={14} />
          WhatsApp
        </button>
      </div>
      {b.customerNote && (
        <div className="info-box">
          <strong>Nota del cliente</strong>
          <p>{b.customerNote}</p>
        </div>
      )}
      <ErrorBox error={error} />
      <div className="booking-actions">
        {b.status === "pendiente" && (
          <button
            className="button primary"
            onClick={() => act(b, "confirmada")}
          >
            <Check size={16} />
            Confirmar
          </button>
        )}
        {["confirmada", "pendiente"].includes(b.status) && (
          <>
            <button className="button secondary" onClick={onEdit}>
              <CalendarDays size={16} />
              Reprogramar
            </button>
            <button
              className="button secondary"
              disabled={b.start > state.meta.now}
              title={
                b.start > state.meta.now
                  ? "Disponible cuando llegue la hora de la cita"
                  : undefined
              }
              onClick={() => act(b, "atendida")}
            >
              Marcar atendida
            </button>
            <button
              className="button secondary"
              disabled={b.start > state.meta.now}
              onClick={() => act(b, "no presentada")}
            >
              No presentada
            </button>
            <button className="button danger" onClick={() => setCancel(true)}>
              Cancelar
            </button>
          </>
        )}
        {["atendida", "no presentada"].includes(b.status) && (
          <button
            className="button secondary"
            onClick={() =>
              act(b, b.status === "atendida" ? "no presentada" : "atendida")
            }
          >
            Corregir asistencia:{" "}
            {b.status === "atendida" ? "no presentada" : "atendida"}
          </button>
        )}
      </div>
      <label className="field note-field">
        Nota interna
        <textarea
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => {
            if (note === b.internalNote) setNoteVersion(b.version);
            setNote(e.target.value);
          }}
          placeholder="Preferencias y detalles de atención. Sin datos sensibles."
        />
      </label>
      <button
        className="button secondary small"
        onClick={save}
        disabled={busy || note === b.internalNote}
      >
        Guardar nota
      </button>
      <div className="history">
        <h3>
          <History size={16} />
          Historial de la cita
        </h3>
        {state.events
          .filter((e) => e.bookingId === b.id)
          .slice()
          .reverse()
          .map((e) => (
            <div className="history-item" key={e.id}>
              <span />
              <div>
                <strong>{e.action}</strong>
                <small>
                  {dateLabel(e.at, "dd MMM")} · {timeLabel(e.at)} · {e.actor}
                </small>
                {e.before && <p>Antes: {e.before}</p>}
                {e.after && <p>Después: {e.after}</p>}
              </div>
            </div>
          ))}
      </div>
      <Modal
        open={cancel}
        onClose={() => setCancel(false)}
        title="¿Cancelar esta cita?"
        description="El hueco quedará libre. La cita y su historial se conservarán."
      >
        <p>
          {c.name} · {dateLabel(b.start)} · {timeLabel(b.start)}
        </p>
        <div className="button-row">
          <button className="button secondary" onClick={() => setCancel(false)}>
            Conservar cita
          </button>
          <button
            className="button danger"
            onClick={async () => {
              await act(b, "cancelada");
              setCancel(false);
            }}
          >
            Sí, cancelar
          </button>
        </div>
      </Modal>
    </>
  );
}
function Clients({
  state,
  inactive,
  setInactive,
  openClient,
  onExport,
  notify,
}: {
  state: State;
  inactive: boolean;
  setInactive: (v: boolean) => void;
  openClient: (id: string) => void;
  onExport: () => void;
  notify: (s: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const flash = useContext(FlashContext);
  const clients = useMemo(
    () =>
      state.clients
        .map((c) => ({ client: c, summary: clientSummary(state, c) }))
        .filter(
          ({ client: c, summary }) =>
            (!inactive || summary.label === "Hace tiempo que no viene") &&
            (c.name
              .toLocaleLowerCase("es")
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .includes(
                query
                  .toLowerCase()
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, ""),
              ) ||
              c.phone.includes(query.replace(/\s/g, ""))),
        )
        // Los clientes recién llegados, primero; el resto, por nombre.
        .sort(
          (a, b) =>
            Number(flash.has(b.client.id)) - Number(flash.has(a.client.id)) ||
            Number(b.client.createdAt === state.meta.now) -
              Number(a.client.createdAt === state.meta.now) ||
            a.client.name.localeCompare(b.client.name, "es"),
        ),
    [state, inactive, query, flash],
  );
  return (
    <>
      <PageTitle
        eyebrow="PERSONAS, NO SOLO CITAS"
        title="Tus clientes"
        description="Conoce su recorrido. Haz que cada visita se sienta cercana."
        action={
          <button className="button secondary" onClick={onExport}>
            <ArrowDownToLine size={16} />
            Exportar clientes
          </button>
        }
      />
      <div className="client-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label="Buscar cliente"
            placeholder="Buscar por nombre o teléfono…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <button
          className={`button ${inactive ? "primary" : "secondary"}`}
          onClick={() => {
            setInactive(!inactive);
            setPage(0);
          }}
        >
          <Clock3 size={16} />
          {inactive ? "Mostrando inactivos" : "Hace tiempo que no vienen"}
        </button>
        <button
          className="button secondary"
          onClick={() =>
            copy(
              tsv({
                headers: ["Nombre", "Teléfono", "Etiqueta"],
                rows: clients
                  .slice(page * 12, page * 12 + 12)
                  .map(({ client: c, summary }) => [
                    c.name,
                    c.phone,
                    summary.label,
                  ]),
              }),
            )
              .then(() => notify("Tabla visible copiada."))
              .catch((e) => notify(e.message))
          }
        >
          <Copy size={15} />
          Copiar tabla
        </button>
      </div>
      <div className="list-summary">
        {clients.length} clientes{" "}
        {inactive
          ? "sin próxima cita y con más de 90 días desde su última visita"
          : ""}
      </div>
      {clients.length ? (
        <div className="client-grid">
          {clients
            .slice(page * 12, page * 12 + 12)
            .map(({ client: c, summary }) => (
              <button
                key={c.id}
                className={`client-card${flashClass(flash.get(c.id))}`}
                onClick={() => openClient(c.id)}
              >
                <div className="client-card-top">
                  <span className="avatar large">
                    {c.name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <ArrowUpRight size={17} />
                </div>
                <h3>
                  {c.name}
                  {c.createdAt === state.meta.now && (
                    <span className="new-tag">Nuevo</span>
                  )}
                </h3>
                <p>{c.phone}</p>
                <span
                  className={`client-tag ${summary.label === "Habitual" ? "habitual" : ""}`}
                  title={summary.explanation}
                >
                  {summary.label}
                </span>
                <div className="client-card-facts">
                  <span>
                    <strong>{summary.visits}</strong> visitas
                  </span>
                  <span>
                    {summary.upcoming
                      ? `Próxima: ${dateLabel(summary.upcoming.start, "d MMM")}`
                      : summary.last
                        ? `Última: ${dateLabel(summary.last.start, "d MMM")}`
                        : "Primera visita por venir"}
                  </span>
                </div>
              </button>
            ))}
        </div>
      ) : (
        <Empty
          title="No encontramos coincidencias"
          text="Prueba con otro nombre o teléfono, o quita el filtro."
        />
      )}
      {clients.length > 12 && (
        <div className="pagination">
          <button
            className="button secondary small"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </button>
          <span>
            Página {page + 1} de {Math.ceil(clients.length / 12)}
          </span>
          <button
            className="button secondary small"
            disabled={(page + 1) * 12 >= clients.length}
            onClick={() => setPage(page + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
    </>
  );
}
function ClientDetails({
  state,
  client: c,
  refresh,
  notify,
  onMessage,
  openBooking,
}: {
  state: State;
  client: Client;
  refresh: (force?: boolean) => Promise<void>;
  notify: (s: string) => void;
  onMessage: () => void;
  openBooking: (id: string) => void;
}) {
  const summary = clientSummary(state, c);
  const [form, setForm] = useState({ ...c });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  async function save() {
    setBusy(true);
    setError("");
    try {
      await api("admin", { action: "client", data: form });
      await refresh(true);
      notify("Ficha de cliente guardada.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="client-summary">
        <span className="client-tag">{summary.label}</span>
        <p>{summary.explanation}</p>
        <div className="detail-facts">
          <div>
            <small>Visitas atendidas</small>
            <strong>{summary.visits}</strong>
          </div>
          <div>
            <small>Cancelaciones / ausencias</small>
            <strong>
              {summary.cancellations} / {summary.misses}
            </strong>
          </div>
          <div>
            <small>Última visita</small>
            <strong>
              {summary.last
                ? `${dateLabel(summary.last.start, "dd MMM yyyy")} · hace ${summary.daysSince} días`
                : "Aún no ha venido"}
            </strong>
          </div>
          <div>
            <small>Servicios habituales</small>
            <strong>{summary.usual.join(", ") || "Por conocer"}</strong>
          </div>
        </div>
        {summary.upcoming && (
          <button
            className="upcoming-client"
            onClick={() => openBooking(summary.upcoming!.id)}
          >
            <CalendarDays size={18} />
            <span>
              Próxima cita
              <strong>
                {dateLabel(summary.upcoming.start, "EEE d MMM")} ·{" "}
                {timeLabel(summary.upcoming.start)}
              </strong>
            </span>
            <ArrowUpRight size={17} />
          </button>
        )}
      </div>
      <div className="button-row">
        <button className="button secondary" onClick={onMessage}>
          <MessageCircle size={15} />
          Preparar WhatsApp
        </button>
        <button
          className="button secondary"
          onClick={() =>
            copy(c.phone)
              .then(() => notify("Teléfono copiado."))
              .catch((e) => setError(e.message))
          }
        >
          <Copy size={14} />
          Copiar teléfono
        </button>
      </div>
      <ErrorBox error={error} />
      <div className="form-row">
        <label className="field">
          Nombre
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="field">
          Teléfono
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </label>
      </div>
      <label className="field">
        Correo electrónico
        <input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </label>
      <label className="field">
        Notas internas
        <textarea
          rows={3}
          maxLength={2000}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
        <small>
          Preferencias de atención. No guardes diagnósticos ni información
          médica.
        </small>
      </label>
      <p className="quiet">
        Privacidad para gestionar citas:{" "}
        {c.privacyConsent ? "aceptada" : "pendiente"}
      </p>
      <label className="check-field">
        <input
          type="checkbox"
          checked={form.communicationConsent}
          onChange={(e) =>
            setForm({ ...form, communicationConsent: e.target.checked })
          }
        />
        Consiente recibir comunicaciones del negocio.
      </label>
      <button className="button primary" disabled={busy} onClick={save}>
        Guardar ficha
      </button>
      <div className="history">
        <h3>
          <History size={16} />
          Historial de citas · {summary.bookings.length}
        </h3>
        {summary.bookings
          .slice()
          .reverse()
          .slice(0, all ? undefined : 8)
          .map((b) => (
            <button
              key={b.id}
              className="client-history-row"
              onClick={() => openBooking(b.id)}
            >
              <span>
                {dateLabel(b.start, "dd MMM yyyy")}
                <small>{b.serviceName}</small>
              </span>
              <Badge status={b.status} />
              <ChevronRight size={15} />
            </button>
          ))}
        {summary.bookings.length > 8 && (
          <TextLink onClick={() => setAll(!all)}>
            {all ? "Ver menos" : "Ver todas las citas"}
          </TextLink>
        )}
      </div>
    </>
  );
}
function Insights({
  state,
  onRecommendation,
}: {
  state: State;
  onRecommendation: (r: Recommendation) => void;
}) {
  const today = dayKey(state.meta.now);
  const [range, setRange] = useState({
    from: weekStart(today),
    to: nextDay(weekStart(today), 6),
  });
  const valid = Boolean(
    range.from &&
    range.to &&
    range.from <= range.to &&
    daysBetween(range.from, range.to).length <= 366,
  );
  const data = useMemo(
    () => metrics(state, valid ? range.from : today, valid ? range.to : today),
    [state, range, valid, today],
  );
  const recs = useMemo(
    () => (valid ? recommendations(state, range.from, range.to) : []),
    [state, range, valid],
  );
  return (
    <>
      <PageTitle
        eyebrow="DATOS QUE TE AYUDAN A DECIDIR"
        title="Cómo va el negocio"
        description="Una mirada sencilla a tu actividad. Y algunas ideas para el siguiente paso."
      />
      <div className="insight-period">
        <div className="view-switch">
          <button
            onClick={() =>
              setRange({
                from: weekStart(today),
                to: nextDay(weekStart(today), 6),
              })
            }
          >
            Esta semana
          </button>
          <button
            onClick={() => setRange({ from: nextDay(today, -29), to: today })}
          >
            Últimos 30 días
          </button>
          <button
            onClick={() => setRange({ from: today, to: nextDay(today, 6) })}
          >
            Próximos 7 días
          </button>
        </div>
        <label>
          Desde
          <input
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </label>
      </div>
      {!valid ? (
        <ErrorBox error="Elige un periodo válido de hasta un año." />
      ) : (
        <>
          <div className="metric-strip insight-metrics">
            <Metric
              label="Citas"
              value={data.count}
              detail={
                data.change === null
                  ? "Sin base anterior para comparar"
                  : `${data.change >= 0 ? "+" : ""}${data.change}% frente al periodo anterior`
              }
              help="Citas no canceladas del periodo, comparadas con el periodo anterior de igual duración."
            />
            <Metric
              label="Ingresos previstos"
              value={money(data.revenue)}
              detail="No equivale a contabilidad"
              help="Suma de precios acordados de citas atendidas y confirmadas. No informa sobre cobros reales."
            />
            <Metric
              label="Ocupación de agenda"
              value={`${data.occupancy}%`}
              detail={`${Math.round(data.capacity / 60)} horas de capacidad`}
              help="Minutos de servicio de citas no canceladas / minutos de horario tras bloqueos. No mide asistencia. Los márgenes no se suman como tiempo de servicio."
            />
            <Metric
              label="Clientes nuevos"
              value={data.fresh}
              detail={`${data.recurring} recurrentes`}
              help="Clientes sin visita atendida anterior a su primera cita del periodo. Cada cliente se cuenta una vez."
            />
          </div>
          {!data.all.length ? (
            <Empty
              title="Aún no hay actividad en este periodo"
              text="Elige otras fechas para explorar los datos de ejemplo."
            />
          ) : (
            <>
              <div className="insight-charts">
                <section className="panel">
                  <div className="panel-heading">
                    <h2>Los servicios que más te piden</h2>
                  </div>
                  <div className="bar-list">
                    {data.serviceCounts.map((s) => (
                      <div key={s.id}>
                        <div>
                          <span>{s.name}</span>
                          <strong>{s.count} citas</strong>
                        </div>
                        <div className="bar-track">
                          <span
                            style={{
                              width: `${data.count ? (s.count / data.count) * 100 : 0}%`,
                              background: s.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    <p className="quiet">
                      Citas del periodo, excluidas las canceladas.
                    </p>
                  </div>
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <h2>Por dónde llegan las reservas</h2>
                  </div>
                  <div className="source-list">
                    {data.sources.map((s, i) => (
                      <div key={s.name}>
                        <span className={`source-icon source-${i}`}>
                          {i === 0 ? (
                            <MessageCircle size={18} />
                          ) : i === 1 ? (
                            <Phone size={18} />
                          ) : i === 2 ? (
                            <UserRound size={18} />
                          ) : (
                            <CalendarDays size={18} />
                          )}
                        </span>
                        <span>{s.name}</span>
                        <strong>{s.count}</strong>
                        <small>
                          {data.count
                            ? Math.round((s.count / data.count) * 100)
                            : 0}
                          %
                        </small>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <div className="attendance-summary">
                <span>
                  <X size={15} />
                  <strong>{data.cancellations}</strong> cancelaciones
                </span>
                <span>
                  <UserRound size={15} />
                  <strong>{data.misses}</strong> ausencias
                </span>
                <p>
                  Son señales para revisar, no conclusiones sobre las personas.
                </p>
              </div>
              <div className="recommendations-heading">
                <span className="insight-spark">
                  <Sparkles size={21} />
                </span>
                <div>
                  <h2>Lo que nos cuentan tus datos</h2>
                  <p>
                    Observaciones basadas en esta agenda, sin predicciones ni
                    promesas.
                  </p>
                </div>
              </div>
              <div className="recommendation-grid">
                {recs.map((r, i) => (
                  <article className="recommendation" key={r.title}>
                    <span className="recommendation-index">0{i + 1}</span>
                    <h3>{r.title}</h3>
                    <p>{r.text}</p>
                    <TextLink onClick={() => onRecommendation(r)}>
                      {r.action}
                    </TextLink>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
function ExportDialog({
  state,
  kind,
  initial,
  notify,
}: {
  state: State;
  kind: "bookings" | "clients";
  initial: Filters;
  notify: (s: string) => void;
}) {
  const [filters, setFilters] = useState(initial);
  const valid = Boolean(
    filters.from && filters.to && filters.from <= filters.to,
  );
  const table = exportTable(state, filters, kind);
  return (
    <>
      <FilterFields state={state} filters={filters} onChange={setFilters} />
      {!valid && (
        <ErrorBox error="La fecha inicial debe ser anterior o igual a la final." />
      )}
      <p className="export-count">
        {table.rows.length}{" "}
        {kind === "clients"
          ? "clientes únicos con citas que coinciden"
          : "citas que coinciden"}{" "}
        con los filtros.
      </p>
      <div className="export-columns">
        <strong>Columnas incluidas</strong>
        <p>{table.headers.join(" · ")}</p>
        <small>
          Sin notas internas, notas del cliente ni historial de cambios.
        </small>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {table.headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, 10).map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="quiet">
        Vista previa de las primeras {Math.min(10, table.rows.length)} filas. La
        descarga incluye todas las coincidencias.
      </p>
      <div className="button-row">
        <button
          className="button primary"
          disabled={!valid || !table.rows.length}
          onClick={() => {
            download(
              `${kind === "clients" ? "clientes" : "citas"}-${filters.from}-${filters.to}.csv`,
              csv(table),
              "text/csv;charset=utf-8",
            );
            notify("CSV descargado para abrirlo en Excel.");
          }}
        >
          <ArrowDownToLine size={16} />
          Descargar CSV
        </button>
        <button
          className="button secondary"
          disabled={!valid || !table.rows.length}
          onClick={() =>
            copy(tsv({ ...table, rows: table.rows.slice(0, 10) }))
              .then(() => notify("Tabla visible copiada."))
              .catch((e) => notify(e.message))
          }
        >
          <Copy size={15} />
          Copiar tabla visible
        </button>
      </div>
    </>
  );
}
function MessageComposer({
  value,
  onSave,
  notify,
}: {
  value: string;
  onSave: (text: string) => Promise<void>;
  notify: (s: string) => void;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <div className="simulation-label">
        <MessageCircle size={16} />
        VISTA PREVIA · NO SE ENVIARÁ
      </div>
      <label className="field">
        Tu mensaje
        <textarea
          rows={6}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <ErrorBox error={error} />
      <div className="button-row">
        <button
          className="button primary"
          disabled={busy || !text.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave(text);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Simular envío
        </button>
        <button
          className="button secondary"
          onClick={() =>
            copy(text)
              .then(() => notify("Mensaje copiado."))
              .catch((e) => setError(e.message))
          }
        >
          <Copy size={15} />
          Copiar mensaje
        </button>
      </div>
    </>
  );
}
