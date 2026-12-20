import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AnaxLogo } from "@/components/brand";
import {
  buildDashboard,
  type Breakdown,
  type Dashboard,
  type Version,
} from "@/domain/funnel";
import { QUESTIONS } from "@/domain/diagnosis";
import { getMetrics } from "@/server/metrics";
import { atTime, dateLabel, dayKey, nextDay } from "@/domain/time";
import {
  METRICS_COOKIE,
  isSignedIn,
  metricsPassword,
} from "@/server/metrics-auth";
import "./metricas.css";

// Panel privado con las métricas de /diagnostico. Contraseña en METRICS_PASSWORD.
export const metadata: Metadata = {
  title: "Métricas · ANAX",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const PERIODS = [
  { id: "7", label: "7 días" },
  { id: "30", label: "30 días" },
  { id: "90", label: "90 días" },
  { id: "todo", label: "Todo" },
] as const;
const DAY = 86400000;
const nf = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const pc = (n: number) => `${String(n).replace(".", ",")} %`;

export default async function Metricas({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  if (!metricsPassword())
    return (
      <Shell>
        <section className="mx-card mx-login">
          <h1>Falta la contraseña</h1>
          <p>
            Para abrir el panel, añade la variable <code>METRICS_PASSWORD</code>{" "}
            en Easypanel (Environment) con la contraseña que quieras y vuelve a
            desplegar.
          </p>
        </section>
      </Shell>
    );
  const jar = await cookies();
  if (!isSignedIn(jar.get(METRICS_COOKIE)?.value)) {
    const error = one(params.error);
    return (
      <Shell>
        <form
          className="mx-card mx-login"
          method="post"
          action="/api/metricas/login"
        >
          <h1>Métricas del diagnóstico</h1>
          <p>Panel privado. Escribe la contraseña para entrar.</p>
          <label>
            <span>Contraseña</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              autoFocus
            />
          </label>
          {error && (
            <p className="mx-error" role="alert">
              {error === "espera"
                ? "Demasiados intentos. Espera unos minutos."
                : "Contraseña incorrecta."}
            </p>
          )}
          <button className="mx-button">Entrar</button>
        </form>
      </Shell>
    );
  }

  const campaign = one(params.campana) || "";
  const version: Version = one(params.version) === "v2" ? "v2" : "v1";
  const { period, day, today, all, d, compare } = loadDashboard(
    one(params.periodo),
    one(params.fecha),
    campaign,
    version,
  );
  const link = (q: Record<string, string>) => {
    const s = new URLSearchParams({
      version,
      periodo: period,
      ...(day ? { fecha: day } : {}),
      ...(campaign ? { campana: campaign } : {}),
      ...q,
    });
    if (s.get("periodo") !== "dia") s.delete("fecha");
    for (const [k, v] of [...s.entries()]) if (!v) s.delete(k);
    return `/metricas?${s}`;
  };

  return (
    <Shell
      actions={
        <form method="post" action="/api/metricas/logout">
          <button className="mx-link">Cerrar sesión</button>
        </form>
      }
    >
      <div className="mx-head">
        <div>
          <h1>Métricas del diagnóstico</h1>
          <p>
            {day ? (
              <strong className="mx-day-title">
                {capital(dateLabel(day, "EEEE d 'de' MMMM 'de' yyyy"))} ·{" "}
              </strong>
            ) : null}
            Visitantes únicos de{" "}
            <code>{version === "v2" ? "/diagnostico-v2" : "/diagnostico"}</code>
            {campaign ? (
              <>
                {" "}
                · campaña <strong>{campaign}</strong>{" "}
                <a href={link({ campana: "" })}>(quitar filtro)</a>
              </>
            ) : null}
          </p>
        </div>
        <div className="mx-periods">
          <nav className="mx-filters mx-versions" aria-label="Versión">
            {(
              [
                ["v1", "Diagnóstico (v1)"],
                ["v2", "Demo directa (v2)"],
              ] as const
            ).map(([id, label]) => (
              <a
                key={id}
                href={link({ version: id, campana: "" })}
                className={version === id ? "is-active" : ""}
                aria-current={version === id ? "page" : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
          <nav className="mx-filters" aria-label="Periodo">
            <a
              href={link({ periodo: "dia", fecha: today })}
              className={day === today ? "is-active" : ""}
              aria-current={day === today ? "page" : undefined}
            >
              Hoy
            </a>
            {PERIODS.map((p) => (
              <a
                key={p.id}
                href={link({ periodo: p.id })}
                className={p.id === period ? "is-active" : ""}
                aria-current={p.id === period ? "page" : undefined}
              >
                {p.label}
              </a>
            ))}
          </nav>
          <form className="mx-day-pick" method="get" action="/metricas">
            <input type="hidden" name="periodo" value="dia" />
            <input type="hidden" name="version" value={version} />
            {campaign && (
              <input type="hidden" name="campana" value={campaign} />
            )}
            {day && (
              <a
                className="mx-day-arrow"
                href={link({ periodo: "dia", fecha: nextDay(day, -1) })}
                aria-label="Día anterior"
              >
                ‹
              </a>
            )}
            <label>
              <span className="mx-sr">Día concreto</span>
              <input
                type="date"
                name="fecha"
                defaultValue={day || today}
                max={today}
                required
              />
            </label>
            {day && day < today && (
              <a
                className="mx-day-arrow"
                href={link({ periodo: "dia", fecha: nextDay(day, 1) })}
                aria-label="Día siguiente"
              >
                ›
              </a>
            )}
            <button className="mx-day-go">Ver día</button>
          </form>
        </div>
      </div>

      <Compare rows={compare} />

      {d.visits === 0 ? (
        <section className="mx-card mx-empty">
          <h2>
            {day
              ? "Ese día no hubo visitas"
              : "Todavía no hay visitas en este periodo"}
          </h2>
          <p>
            Las métricas empiezan a contar desde que se despliega esta versión.
            Abre{" "}
            <code>{version === "v2" ? "/diagnostico-v2" : "/diagnostico"}</code>{" "}
            en el móvil para ver aparecer la primera.
          </p>
        </section>
      ) : (
        <Body d={d} all={all} link={link} hourly={Boolean(day)} />
      )}
      <p className="mx-foot">
        Datos anónimos: un identificador aleatorio por navegador, sin nombres,
        teléfonos ni IP. Los nombres y teléfonos de los contactos solo llegan
        por correo.
      </p>
    </Shell>
  );
}

/** Lee los eventos del periodo (o de un día concreto, en hora de Madrid) y
 *  calcula el panel de la versión elegida, con y sin filtro de campaña, más la
 *  comparativa de las dos versiones. */
function loadDashboard(
  periodParam: string | undefined,
  dateParam: string | undefined,
  campaign: string,
  version: Version,
) {
  const now = Date.now();
  const today = dayKey(new Date(now));
  let period: string;
  let day = "";
  let from: number;
  let to = now;
  let hourly = false;
  if (periodParam === "dia") {
    const valid =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam <= today;
    period = "dia";
    day = valid ? dateParam : today;
    from = Date.parse(atTime(day, "00:00"));
    to = Date.parse(atTime(nextDay(day, 1), "00:00")) - 1;
    hourly = true;
  } else {
    period = (PERIODS.find((p) => p.id === periodParam) || PERIODS[1]).id;
    from = period === "todo" ? 0 : now - Number(period) * DAY;
  }
  const events = getMetrics().between(from, to);
  if (period === "todo")
    from = Math.max(events[0]?.at ?? now - 30 * DAY, now - 365 * DAY);
  const opts = { from, to, hourly };
  const all = buildDashboard(events, { ...opts, version });
  const d = campaign
    ? buildDashboard(events, { ...opts, version, campaign })
    : all;
  const other = buildDashboard(events, {
    ...opts,
    version: version === "v1" ? "v2" : "v1",
  });
  const compare = (version === "v1" ? [all, other] : [other, all]).map((x) => ({
    version: x.version,
    visits: x.visits,
    key: x.diagnoses,
    keyLabel: x.keyLabel,
    forms: x.forms,
    leads: x.leads,
    conversion: x.conversion,
  }));
  return { period, day, today, all, d, compare };
}
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function Shell({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mx">
      <header className="mx-top">
        <span className="mx-brand">
          <AnaxLogo title="ANAX" />
          <span>Métricas</span>
        </span>
        {actions}
      </header>
      <main className="mx-main">{children}</main>
    </div>
  );
}

function Body({
  d,
  all,
  link,
  hourly,
}: {
  d: Dashboard;
  all: Dashboard;
  link: (q: Record<string, string>) => string;
  /** Un solo día: la gráfica va por horas. */
  hourly: boolean;
}) {
  const slot = (key: string) => (hourly ? key : dayLabel(key));
  const maxDay = Math.max(1, ...d.daily.map((x) => x.visits));
  return (
    <>
      <section className="mx-kpis" aria-label="Resumen">
        <Kpi
          label="Visitas"
          value={nf(d.visits)}
          note={`${nf(d.returning)} vuelven otro día`}
        />
        <Kpi
          label={d.keyLabel}
          value={nf(d.diagnoses)}
          note={`${pc(pct(d.diagnoses, d.visits))} de las visitas`}
        />
        <Kpi
          label="Llegan al formulario"
          value={nf(d.forms)}
          note={`${pc(pct(d.forms, d.visits))} de las visitas`}
        />
        <Kpi
          label="Pulsan WhatsApp"
          value={nf(d.whatsapp)}
          note="Botón o envío por WhatsApp"
        />
        <Kpi
          label="Dejan su teléfono"
          value={nf(d.leads)}
          note={`Conversión ${pc(d.conversion)}`}
          strong
        />
      </section>

      {d.leadErrors > 0 && (
        <p className="mx-callout is-warning" role="alert">
          <strong>
            {nf(d.leadErrors)}{" "}
            {d.leadErrors === 1 ? "persona intentó" : "personas intentaron"}{" "}
            enviar el formulario y falló.
          </strong>{" "}
          Revisa que <code>RESEND_API_KEY</code> esté puesta en Easypanel.
          Mientras, se les ofrece mandar sus datos por WhatsApp.
        </p>
      )}
      {d.worstStep && d.worstStep.dropFromPrevious > 0 && (
        <p className="mx-callout">
          <strong>Donde más gente se va:</strong> antes de «
          {d.worstStep.label.charAt(0).toLowerCase() +
            d.worstStep.label.slice(1)}
          ». Se pierde el {pc(d.worstStep.dropFromPrevious)} de quienes llegaban
          al paso anterior.
        </p>
      )}

      <section className="mx-card" aria-labelledby="mx-funnel">
        <h2 id="mx-funnel">El embudo, paso a paso</h2>
        <p className="mx-sub">
          Cuántos visitantes llegan a cada paso y cuántos se pierden respecto al
          anterior.
        </p>
        <ol className="mx-funnel">
          {d.funnel.map((s, i) => (
            <li
              key={s.id}
              className={d.worstStep?.id === s.id ? "is-worst" : ""}
            >
              <span className="mx-funnel-label">{s.label}</span>
              <span className="mx-bar-track" aria-hidden>
                <span
                  className="mx-bar"
                  style={{ width: `${Math.max(s.ofVisits, 0.5)}%` }}
                  title={`${s.label}: ${nf(s.visitors)} (${pc(s.ofVisits)} de las visitas)`}
                />
              </span>
              <span className="mx-funnel-num">
                <strong>{nf(s.visitors)}</strong>
                <small>{pc(s.ofVisits)}</small>
              </span>
              <span className="mx-funnel-drop">
                {i > 0 && s.dropFromPrevious > 0
                  ? `−${pc(s.dropFromPrevious)}`
                  : ""}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-card" aria-labelledby="mx-days">
        <h2 id="mx-days">{hourly ? "Visitas por hora" : "Visitas por día"}</h2>
        <p className="mx-sub">
          {hourly
            ? "Visitantes nuevos en cada hora del día (hora de Madrid). Pasa el ratón por una barra para ver los contactos de esa hora."
            : "Visitantes nuevos cada día. Pasa el ratón por una barra para ver los contactos de ese día."}
        </p>
        <div
          className="mx-days"
          role="img"
          aria-label={hourly ? "Visitas por hora" : "Visitas por día"}
        >
          {d.daily.map((x) => (
            <span
              key={x.day}
              className="mx-day"
              title={`${slot(x.day)}: ${nf(x.visits)} visitas, ${nf(x.leads)} contactos`}
            >
              <span
                className="mx-day-bar"
                style={{ height: `${(x.visits / maxDay) * 100}%` }}
              />
              {x.leads > 0 && <i className="mx-day-lead" aria-hidden />}
            </span>
          ))}
        </div>
        <div className="mx-days-axis" aria-hidden>
          <span>{slot(d.daily[0].day)}</span>
          <span>
            máx. {nf(maxDay)} visitas/{hourly ? "hora" : "día"} · ●{" "}
            {hourly ? "hora" : "día"} con contactos
          </span>
          <span>{slot(d.daily.at(-1)!.day)}</span>
        </div>
        <details className="mx-table-toggle">
          <summary>Ver como tabla</summary>
          <table className="mx-table">
            <thead>
              <tr>
                <th>{hourly ? "Hora" : "Día"}</th>
                <th>Visitas</th>
                <th>Contactos</th>
              </tr>
            </thead>
            <tbody>
              {(hourly ? d.daily : [...d.daily].reverse()).map((x) => (
                <tr key={x.day}>
                  <td>{slot(x.day)}</td>
                  <td>{nf(x.visits)}</td>
                  <td>{nf(x.leads)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="mx-card" aria-labelledby="mx-campaigns">
        <h2 id="mx-campaigns">Campañas</h2>
        <p className="mx-sub">
          Según el <code>utm_campaign</code> del enlace con el que llegaron.
          Pulsa una para filtrar todo el panel.
        </p>
        <div className="mx-table-wrap">
          <table className="mx-table">
            <thead>
              <tr>
                <th>Campaña</th>
                <th>Visitas</th>
                <th>{d.version === "v2" ? "Demos creadas" : "Diagnósticos"}</th>
                <th>Contactos</th>
                <th>Conversión</th>
              </tr>
            </thead>
            <tbody>
              {all.campaigns.map((c) => (
                <tr key={c.campaign}>
                  <td>
                    <a href={link({ campana: c.campaign })}>{c.campaign}</a>
                  </td>
                  <td>{nf(c.visits)}</td>
                  <td>{nf(c.diagnoses)}</td>
                  <td>{nf(c.leads)}</td>
                  <td>{pc(c.conversion)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {d.version === "v1" && (
        <section className="mx-grid" aria-label="Respuestas del diagnóstico">
          <Bars title="Tipo de negocio" items={d.sectors} />
          <Bars title={QUESTIONS.messages.title} items={d.answers.messages} />
          <Bars title={QUESTIONS.closed.title} items={d.answers.closed} />
          <Bars title={QUESTIONS.noShows.title} items={d.answers.noShows} />
        </section>
      )}
      {d.averageLoss !== null && (
        <p className="mx-callout is-neutral">
          <strong>Pérdida media estimada</strong> de quienes hacen el
          diagnóstico: unos {nf(d.averageLoss)} € al mes.
        </p>
      )}

      {d.version === "v2" && (
        <section className="mx-grid" aria-label="Tipo de negocio">
          <Bars
            title="Tipo de negocio de quienes crean su demo"
            items={d.sectors}
          />
        </section>
      )}
      <section className="mx-grid" aria-label="Contactos y acciones">
        <Bars title="¿Cuándo quieren que les llaméis?" items={d.callbacks} />
        <Bars title="Otras acciones (visitantes)" items={d.actions} plain />
      </section>
    </>
  );
}

const pct = (part: number, total: number) =>
  total ? Math.round((part / total) * 1000) / 10 : 0;
const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** v1 contra v2 en el mismo periodo: qué versión trae más contactos. */
function Compare({
  rows,
}: {
  rows: {
    version: Version;
    visits: number;
    key: number;
    keyLabel: string;
    forms: number;
    leads: number;
    conversion: number;
  }[];
}) {
  if (rows.every((r) => r.visits === 0)) return null;
  const best = [...rows].sort((a, b) => b.conversion - a.conversion)[0];
  return (
    <section className="mx-card" aria-labelledby="mx-compare">
      <h2 id="mx-compare">Comparativa de versiones</h2>
      <p className="mx-sub">
        Mismo periodo, sin filtro de campaña. Conversión = dejan su teléfono /
        visitas.
      </p>
      <div className="mx-table-wrap">
        <table className="mx-table">
          <thead>
            <tr>
              <th>Versión</th>
              <th>Visitas</th>
              <th>Paso clave</th>
              <th>Formulario</th>
              <th>Contactos</th>
              <th>Conversión</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.version}
                className={
                  r === best && best.leads > 0 ? "mx-row-best" : undefined
                }
              >
                <td>
                  {r.version === "v1"
                    ? "Diagnóstico (v1)"
                    : "Demo directa (v2)"}
                </td>
                <td>{nf(r.visits)}</td>
                <td>
                  {nf(r.key)} <small>{r.keyLabel.toLowerCase()}</small>
                </td>
                <td>{nf(r.forms)}</td>
                <td>{nf(r.leads)}</td>
                <td>
                  <strong>{pc(r.conversion)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Kpi({
  label,
  value,
  note,
  strong,
}: {
  label: string;
  value: string;
  note: string;
  strong?: boolean;
}) {
  return (
    <div className={`mx-kpi${strong ? " is-strong" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function Bars({
  title,
  items,
  plain,
}: {
  title: string;
  items: Breakdown;
  plain?: boolean;
}) {
  const total = items.reduce((a, b) => a + b.count, 0);
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="mx-card mx-bars">
      <h3>{title}</h3>
      {total === 0 ? (
        <p className="mx-sub">Sin datos todavía.</p>
      ) : (
        <ul>
          {items.map((i) => (
            <li key={i.label}>
              <span className="mx-bars-label">{i.label}</span>
              <span className="mx-bar-track" aria-hidden>
                <span
                  className="mx-bar"
                  style={{ width: `${(i.count / max) * 100}%` }}
                  title={`${i.label}: ${nf(i.count)}`}
                />
              </span>
              <span className="mx-bars-num">
                {nf(i.count)}
                {!plain && <small> · {pc(pct(i.count, total))}</small>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
