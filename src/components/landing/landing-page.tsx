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
  Play,
  Users,
} from "lucide-react";
import { AnaLogo, AnaMark } from "@/components/brand";
import { ContactForm } from "@/components/contact";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { LandingVideo } from "@/components/landing-video";
import {
  BRAND,
  CITY,
  EMAIL,
  FAQ,
  FOUNDERS,
  isFilled,
  LAUNCH_SLOTS,
  LEGAL_LINKS,
  pendingPlaceholders,
  PHONE,
  PRICE_FROM,
  PROBLEM_POINTS,
  PRODUCT_NAME,
  SHOW_PRICE,
  whatsappUrl,
} from "@/config/site";
import type { SectorCopy } from "@/config/sectors";
import { CtaTracker } from "./cta-tracker";
import { FloatingDemo } from "./floating-demo";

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

const initials = (name: string) =>
  name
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

let warned = false;
function warnPending() {
  if (warned || process.env.NODE_ENV === "production") return;
  warned = true;
  const pending = pendingPlaceholders();
  if (pending.length)
    console.warn(
      `[landing] Datos pendientes en src/config/site.ts (no se muestran): ${pending.join(", ")}`,
    );
}

export function LandingPage({ copy }: { copy: SectorCopy }) {
  warnPending();
  const product = isFilled(PRODUCT_NAME) ? PRODUCT_NAME : "";
  const phone = isFilled(PHONE) ? PHONE : "";
  const email = isFilled(EMAIL) ? EMAIL : "";
  const showPrice = SHOW_PRICE && isFilled(PRICE_FROM);
  const problems = PROBLEM_POINTS.filter(isFilled);
  const faq = FAQ.filter((f) => isFilled(f.question) && isFilled(f.answer));
  const founders = FOUNDERS.filter((f) => isFilled(f.name));
  const kicker = [product, "Reservas por WhatsApp"].filter(Boolean).join(" · ");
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
    <>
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
              {product && <span className="lp-logo-product">{product}</span>}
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
                href={whatsappUrl()}
                data-cta="header"
                target="_blank"
                rel="noopener noreferrer"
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
              {kicker}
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
                <Link
                  className="lp-btn lp-btn-primary lp-btn-lg"
                  href="/demo"
                  data-cta="hero-demo"
                >
                  Pruébalo ahora · sin registro{" "}
                  <ArrowRight size={18} aria-hidden />
                </Link>
                <small>
                  Reserva como un cliente y mira cómo le llega al negocio. Tarda
                  1 minuto.
                </small>
              </div>
              <a
                className="lp-btn lp-btn-ghost lp-btn-lg lp-only-mobile"
                href="#video"
                data-cta="hero-video"
              >
                <Play size={16} aria-hidden /> Ver vídeo (40 s)
              </a>
            </div>
          </section>

          {/* 2. Vídeo / demo */}
          <section
            id="video"
            className="lp-stage"
            aria-label="Vídeo de presentación"
          >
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
              <Link
                className="lp-btn lp-btn-ghost"
                href="/demo"
                data-cta="video-demo"
              >
                Pruébalo tú en la demo <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </section>

          {/* 3. El problema */}
          {problems.length > 0 && (
            <section className="lp-problem" aria-labelledby="lp-problem-title">
              <h2 id="lp-problem-title" className="lp-sr">
                El problema
              </h2>
              <ul style={{ "--n": problems.length } as React.CSSProperties}>
                {problems.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          )}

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
                Estamos empezando y queremos hacerlo bien contigo. A cambio,
                solo te pedimos tu opinión sincera.
              </p>
              {showPrice && (
                <p className="lp-price">
                  Después, desde <strong>{PRICE_FROM} €/mes</strong>. Sin
                  permanencia.
                </p>
              )}
              <a
                className="lp-btn lp-btn-primary lp-btn-lg"
                href={whatsappUrl(
                  "Hola, quiero una plaza de la oferta de lanzamiento de ANA para mi negocio",
                )}
                data-cta="oferta"
                target="_blank"
                rel="noopener noreferrer"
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
            {founders.length > 0 && (
              <>
                <ul className="lp-team">
                  {founders.map((f) => (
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
                      {isFilled(f.role) && <small>{f.role}</small>}
                    </li>
                  ))}
                </ul>
                <p className="lp-team-text">
                  Somos {joinNames(founders.map((f) => f.name))}, de {CITY}.
                  Desarrollamos nosotros mismos el producto, te lo instalamos y
                  nos tienes a un mensaje de distancia.
                </p>
              </>
            )}
            <p className="lp-team-contact">
              {phone && (
                <a
                  href={`tel:${phone.replace(/\s/g, "")}`}
                  data-cta="equipo-tel"
                >
                  <Phone size={16} aria-hidden /> {phone}
                </a>
              )}
              <a
                href={whatsappUrl()}
                data-cta="equipo-whatsapp"
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={16} /> Escríbenos por WhatsApp
              </a>
            </p>
          </section>

          {/* 8. FAQ */}
          {faq.length > 0 && (
            <section className="lp-section" aria-labelledby="lp-faq-title">
              <p className="lp-kicker">Preguntas frecuentes</p>
              <h2 id="lp-faq-title">Lo que nos suelen preguntar</h2>
              <div className="lp-faq">
                {faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* 9. Contacto */}
          <section
            id="contacto"
            className="lp-final"
            aria-labelledby="lp-final-title"
          >
            <AnaLogo className="lp-final-logo" title="" />
            <h2 id="lp-final-title">¿Lo vemos funcionando en tu negocio?</h2>
            <p>
              Te lo enseñamos con tus servicios y tus horarios. Sin compromiso.
            </p>
            <div className="lp-contact-card">
              <ContactForm origin="contacto" />
            </div>
            <Link
              className="lp-btn lp-btn-ghost lp-btn-lg lp-final-demo"
              href="/demo"
              data-cta="cta-final-demo"
            >
              Entrar en la demo <ArrowRight size={18} aria-hidden />
            </Link>
            <p className="lp-final-note">
              ¿Necesitas otra cosa? También desarrollamos software a medida y
              automatizaciones.{" "}
              <a
                className="lp-inline-link"
                href={whatsappUrl(
                  "Hola, me interesa un software a medida o una automatización para mi negocio",
                )}
                data-cta="software-a-medida"
                target="_blank"
                rel="noopener noreferrer"
              >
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
            {email && (
              <li>
                <Mail size={14} aria-hidden />
                <a href={`mailto:${email}`}>{email}</a>
              </li>
            )}
            {phone && (
              <li>
                <Phone size={14} aria-hidden />
                <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a>
              </li>
            )}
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

        <FloatingDemo />
      </div>
    </>
  );
}
