import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AnaxLogo } from "@/components/brand";
import {
  buildDashboard,
  type Breakdown,
  type Dashboard,
} from "@/domain/funnel";
import { QUESTIONS } from "@/domain/diagnosis";
import { getMetrics } from "@/server/metrics";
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

  const period =
    PERIODS.find((p) => p.id === one(params.periodo)) || PERIODS[1];
  const campaign = one(params.campana) || "";
  const { all, d } = loadDashboard(period.id, campaign);
  const link = (q: Record<string, string>) => {
    const s = new URLSearchParams({
      periodo: period.id,
      ...(campaign ? { campana: campaign } : {}),
      ...q,
    });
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
            Visitantes únicos de <code>/diagnostico</code>
            {campaign ? (
              <>
                {" "}
                · campaña <strong>{campaign}</strong>{" "}
                <a href={link({ campana: "" })}>(quitar filtro)</a>
              </>
            ) : null}
          </p>
        </div>
        <nav className="mx-filters" aria-label="Periodo">
          {PERIODS.map((p) => (
            <a
              key={p.id}
              href={link({ periodo: p.id })}
              className={p.id === period.id ? "is-active" : ""}
              aria-current={p.id === period.id ? "page" : undefined}
            >
              {p.label}
            </a>
          ))}
        </nav>
      </div>

      {d.visits === 0 ? (
        <section className="mx-card mx-empty">
          <h2>Todavía no hay visitas en este periodo</h2>
          <p>
            Las métricas empiezan a contar desde que se despliega esta versión.
            Abre <code>/diagnostico</code> en el móvil para ver aparecer la
            primera.
          </p>
        </section>
      ) : (
        <Body d={d} all={all} link={link} />
      )}
      <p className="mx-foot">
        Datos anónimos: un identificador aleatorio por navegador, sin nombres,
        teléfonos ni IP. Los nombres y teléfonos de los contactos solo llegan
        por correo.
      </p>
    </Shell>
  );
}

/** Lee los eventos del periodo y calcula el panel (con y sin filtro de campaña). */
function loadDashboard(periodId: string, campaign: string) {
  const now = Date.now();
  let from = periodId === "todo" ? 0 : now - Number(periodId) * DAY;
  const events = getMetrics().since(from);
  if (periodId === "todo")
    from = Math.max(events[0]?.at ?? now - 30 * DAY, now - 365 * DAY);
  const all = buildDashboard(events, { from, to: now });
  const d = campaign
    ? buildDashboard(events, { from, to: now, campaign })
    : all;
  return { all, d };
}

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
}: {
  d: Dashboard;
  all: Dashboard;
  link: (q: Record<string, string>) => string;
}) {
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
          label="Ven su diagnóstico"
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
        <h2 id="mx-days">Visitas por día</h2>
        <p className="mx-sub">
          Visitantes nuevos cada día. Pasa el ratón por una barra para ver los
          contactos de ese día.
        </p>
        <div className="mx-days" role="img" aria-label="Visitas por día">
          {d.daily.map((x) => (
            <span
              key={x.day}
              className="mx-day"
              title={`${dayLabel(x.day)}: ${nf(x.visits)} visitas, ${nf(x.leads)} contactos`}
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
          <span>{dayLabel(d.daily[0].day)}</span>
          <span>máx. {nf(maxDay)} visitas/día · ● día con contactos</span>
          <span>{dayLabel(d.daily.at(-1)!.day)}</span>
        </div>
        <details className="mx-table-toggle">
          <summary>Ver como tabla</summary>
          <table className="mx-table">
            <thead>
              <tr>
                <th>Día</th>
                <th>Visitas</th>
                <th>Contactos</th>
              </tr>
            </thead>
            <tbody>
              {[...d.daily].reverse().map((x) => (
                <tr key={x.day}>
                  <td>{dayLabel(x.day)}</td>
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
                <th>Diagnósticos</th>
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

      <section className="mx-grid" aria-label="Respuestas del diagnóstico">
        <Bars title="Tipo de negocio" items={d.sectors} />
        <Bars title={QUESTIONS.messages.title} items={d.answers.messages} />
        <Bars title={QUESTIONS.closed.title} items={d.answers.closed} />
        <Bars title={QUESTIONS.noShows.title} items={d.answers.noShows} />
      </section>
      {d.averageLoss !== null && (
        <p className="mx-callout is-neutral">
          <strong>Pérdida media estimada</strong> de quienes hacen el
          diagnóstico: unos {nf(d.averageLoss)} € al mes.
        </p>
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
