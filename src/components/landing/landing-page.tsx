import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Clock,
  LayoutDashboard,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Users,
} from "lucide-react";
import { AnaLogo, AnaMark } from "@/components/brand";
import { LandingVideo } from "@/components/landing-video";
import {
  BRAND,
  CITY,
  EMAIL,
  FAQ,
  FOUNDERS,
  LAUNCH_SLOTS,
  LEGAL_LINKS,
  PHONE,
  PRICE_FROM,
  PROBLEM_POINTS,
  PRODUCT_NAME,
  SHOW_PRICE,
  WHATSAPP_AGENT_URL,
  WHATSAPP_CONTACT_URL,
} from "@/config/site";
import type { SectorCopy } from "@/config/sectors";
import { CtaTracker } from "./cta-tracker";
import { FloatingWhatsApp } from "./floating-whatsapp";
import { WhatsAppIcon } from "./whatsapp-icon";

const features = [
  {
    icon: CalendarCheck,
    title: "Reservas mientras trabajas",
    text: "Tus clientes eligen servicio, día y hora por WhatsApp o desde el móvil, a cualquier hora. Tú no coges el teléfono.",
  },
  {
    icon: Clock,
    title: "Tu agenda, sin papeles",
    text: "Tu día y tu semana de un vistazo. Bloquea vacaciones u horas libres en segundos y el agente lo respeta.",
  },
  {
    icon: Users,
    title: "Cada cliente, controlado",
    text: "Historial de citas y notas de cada cliente. Lo encuentras al momento.",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Sabes cómo va tu negocio",
    text: "Citas, ausencias y servicios más pedidos, explicado claro, sin gráficos raros.",
  },
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

const initials = (name: string) =>
  name
    .replace(/[[\]]/g, "")
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");

const photoExists = (photo: string) =>
  fs.existsSync(path.join(process.cwd(), "public", photo));

const joinNames = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`
    : names[0];

export function LandingPage({ copy }: { copy: SectorCopy }) {
  const steps = [
    {
      icon: MessageCircle,
      title: "Tu cliente escribe por WhatsApp",
      text: `Como haría siempre. Por ejemplo: “${copy.exampleMessage}”`,
    },
    {
      icon: CalendarDays,
      title: "El agente le da hueco y reserva",
      text: `Consulta tu agenda real, propone horas para ${copy.services.join(", ")}… y confirma la cita.`,
    },
    {
      icon: LayoutDashboard,
      title: "Tú lo ves en tu panel",
      text: "La cita aparece sola en tu agenda, con los datos del cliente.",
    },
  ];
  return (
    <div className="lp">
      <CtaTracker />
      <a className="lp-skip" href="#contenido">
        Saltar al contenido
      </a>

      {/* 0. Header */}
      <header className="lp-nav">
        <div className="lp-nav-inner">
          <Link href="/" className="lp-logo" aria-label={`${BRAND}, inicio`}>
            <AnaMark size={34} />
            <span className="lp-logo-text">{BRAND}</span>
            <span className="lp-logo-product">{PRODUCT_NAME}</span>
          </Link>
          <nav className="lp-nav-actions" aria-label="Acciones principales">
            <Link
              className="lp-btn lp-btn-ghost lp-btn-sm lp-hide-xs"
              href="/demo"
              data-cta="header-demo"
            >
              Probar la demo
            </Link>
            <a
              className="lp-btn lp-btn-primary lp-btn-sm"
              href={WHATSAPP_CONTACT_URL}
              data-cta="header-hablemos"
              {...ext}
            >
              <WhatsAppIcon size={16} /> Hablemos
            </a>
          </nav>
        </div>
      </header>

      <main id="contenido">
        {/* 1. Hero */}
        <section className="lp-hero">
          <p className="lp-kicker">
            {PRODUCT_NAME} · Reservas por WhatsApp
            {copy.sector ? ` para ${copy.sector}` : ""}
          </p>
          <h1>
            {copy.title.split(". ")[0]}.
            <br />
            <span>{copy.title.split(". ").slice(1).join(". ")}</span>
          </h1>
          <p className="lp-lead">{copy.subtitle}</p>
          <div className="lp-hero-ctas">
            <div className="lp-cta-main">
              <a
                className="lp-btn lp-btn-primary lp-btn-lg"
                href={WHATSAPP_AGENT_URL}
                data-cta="hero-whatsapp"
                {...ext}
              >
                <WhatsAppIcon size={20} /> Pruébalo ahora por WhatsApp
              </a>
              <small>
                Escribe al agente y reserva una cita de prueba. Tarda 1 minuto.
              </small>
            </div>
            <Link
              className="lp-btn lp-btn-ghost lp-btn-lg"
              href="/demo"
              data-cta="hero-demo"
            >
              Ver el panel de demo <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </section>

        {/* 2. Vídeo / demo */}
        <section className="lp-stage" aria-label="Vídeo de presentación">
          <ol className="lp-steps" aria-label="Cómo empezar">
            <li className="is-active">
              <span>1</span> Mira el vídeo
            </li>
            <li>
              <span>2</span> Pruébalo tú
            </li>
          </ol>
          <LandingVideo />
          <div className="lp-after">
            <a
              className="lp-btn lp-btn-ghost"
              href={WHATSAPP_AGENT_URL}
              data-cta="video-whatsapp"
              {...ext}
            >
              <WhatsAppIcon size={16} /> Háblale al agente por WhatsApp
            </a>
          </div>
        </section>

        {/* 3. El problema */}
        <section className="lp-problem" aria-labelledby="lp-problem-title">
          <h2 id="lp-problem-title" className="lp-sr">
            El problema
          </h2>
          <ul>
            {PROBLEM_POINTS.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>

        {/* 4. Cómo funciona */}
        <section className="lp-section" aria-labelledby="lp-how-title">
          <p className="lp-kicker">Cómo funciona</p>
          <h2 id="lp-how-title">Así de simple, en 3 pasos</h2>
          <ol className="lp-grid lp-grid-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="lp-card">
                <div className="lp-card-top">
                  <span className="lp-icon">
                    <Icon size={20} aria-hidden />
                  </span>
                  <span className="lp-index">0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. Qué incluye */}
        <section className="lp-section" aria-labelledby="lp-features-title">
          <p className="lp-kicker">Qué incluye</p>
          <h2 id="lp-features-title">Todo tu negocio, en un solo sitio</h2>
          <div className="lp-grid">
            {features.map(({ icon: Icon, title, text }, i) => (
              <article key={title} className="lp-card">
                <div className="lp-card-top">
                  <span className="lp-icon">
                    <Icon size={20} aria-hidden />
                  </span>
                  <span className="lp-index">0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 6. Oferta de lanzamiento */}
        <section className="lp-section" aria-labelledby="lp-offer-title">
          <div className="lp-offer">
            <span className="lp-badge">Oferta de lanzamiento</span>
            <h2 id="lp-offer-title">
              Primeros {LAUNCH_SLOTS} negocios: instalación gratis y el primer
              mes sin coste
            </h2>
            <p>
              Estamos empezando y queremos hacerlo bien contigo. A cambio, solo
              te pedimos tu opinión sincera.
            </p>
            {SHOW_PRICE && (
              <p className="lp-price">
                Después, desde <strong>{PRICE_FROM} €/mes</strong>. Sin
                permanencia.
              </p>
            )}
            <a
              className="lp-btn lp-btn-primary lp-btn-lg"
              href={WHATSAPP_CONTACT_URL}
              data-cta="oferta"
              {...ext}
            >
              <WhatsAppIcon size={20} /> Quiero una plaza
            </a>
          </div>
        </section>

        {/* 7. Quiénes somos */}
        <section className="lp-section" aria-labelledby="lp-team-title">
          <p className="lp-kicker">Quiénes somos</p>
          <h2 id="lp-team-title">
            Detrás de esto hay personas, no un call center
          </h2>
          <ul className="lp-team">
            {FOUNDERS.map((f) => (
              <li key={f.name + f.photo}>
                {photoExists(f.photo) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.photo}
                    alt={`Foto de ${f.name}`}
                    width={96}
                    height={96}
                  />
                ) : (
                  <span className="lp-avatar" aria-hidden>
                    {initials(f.name)}
                  </span>
                )}
                <strong>{f.name}</strong>
                <small>{f.role}</small>
              </li>
            ))}
          </ul>
          <p className="lp-team-text">
            Somos {joinNames(FOUNDERS.map((f) => f.name))}, de {CITY}.
            Desarrollamos nosotros mismos el producto, te lo instalamos y nos
            tienes a un WhatsApp de distancia.
          </p>
          <p className="lp-team-contact">
            <a href={`tel:${PHONE.replace(/\s/g, "")}`} data-cta="equipo-tel">
              <Phone size={16} aria-hidden /> {PHONE}
            </a>
            <a href={WHATSAPP_CONTACT_URL} data-cta="equipo-whatsapp" {...ext}>
              <WhatsAppIcon size={16} /> Escríbenos por WhatsApp
            </a>
          </p>
        </section>

        {/* 8. FAQ */}
        <section className="lp-section" aria-labelledby="lp-faq-title">
          <p className="lp-kicker">Preguntas frecuentes</p>
          <h2 id="lp-faq-title">Lo que nos suelen preguntar</h2>
          <div className="lp-faq">
            {FAQ.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 9. CTA final */}
        <section className="lp-final" aria-labelledby="lp-final-title">
          <AnaLogo className="lp-final-logo" title="" />
          <h2 id="lp-final-title">¿Lo vemos funcionando en tu negocio?</h2>
          <p>
            Te lo enseñamos con tus servicios y tus horarios. Sin compromiso.
          </p>
          <div className="lp-final-ctas">
            <a
              className="lp-btn lp-btn-primary lp-btn-lg"
              href={WHATSAPP_CONTACT_URL}
              data-cta="cta-final"
              {...ext}
            >
              <WhatsAppIcon size={20} /> Hablemos por WhatsApp
            </a>
            <Link
              className="lp-btn lp-btn-ghost lp-btn-lg"
              href="/demo"
              data-cta="cta-final-demo"
            >
              Entrar en la demo <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <p className="lp-final-note">
            ¿Necesitas otra cosa? También desarrollamos software a medida y
            automatizaciones.{" "}
            <a href={WHATSAPP_CONTACT_URL} data-cta="cta-final-medida" {...ext}>
              Cuéntanoslo
            </a>
          </p>
        </section>
      </main>

      {/* 10. Footer */}
      <footer className="lp-footer">
        <div className="lp-footer-brand">
          <AnaLogo className="lp-footer-logo" />
          <span>{BRAND} · Software para pequeños negocios</span>
        </div>
        <ul className="lp-footer-contact">
          <li>
            <Mail size={14} aria-hidden />
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </li>
          <li>
            <Phone size={14} aria-hidden />
            <a href={`tel:${PHONE.replace(/\s/g, "")}`}>{PHONE}</a>
          </li>
          <li>
            <MapPin size={14} aria-hidden />
            {CITY}
          </li>
        </ul>
        <nav className="lp-footer-legal" aria-label="Información legal">
          {LEGAL_LINKS.map((l) => (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
      </footer>

      {/* Botón flotante (solo móvil) */}
      <FloatingWhatsApp href={WHATSAPP_CONTACT_URL} />
    </div>
  );
}
