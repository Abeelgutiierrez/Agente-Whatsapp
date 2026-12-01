import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { ArrowRight, Mail, MapPin, Phone, Play } from "lucide-react";
import { AnaxLogo } from "@/components/brand";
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
  INSTALL_PRICE,
  PROBLEM_POINTS,
  SHOW_PRICE,
  whatsappUrl,
} from "@/config/site";
import type { SectorCopy } from "@/config/sectors";
import { CtaTracker } from "./cta-tracker";
import { FloatingDemo } from "./floating-demo";

// Misma familia visual que ANAX Firma: zonas negras arriba y abajo, papel en medio,
// la X azul como único acento y cada función enseñada con un trocito real de la interfaz.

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

/** El chat del hero: lo que de verdad pasa cuando un cliente escribe (datos ficticios). */
function HeroChat({ copy }: { copy: SectorCopy }) {
  const service = copy.services[0] ?? "una cita";
  return (
    <figure
      className="lp-chat"
      aria-label="Ejemplo de reserva por WhatsApp, con datos ficticios"
    >
      <div className="lp-chat-head">
        <span className="lp-chat-av" aria-hidden>
          <WhatsAppIcon size={16} />
        </span>
        <div>
          <b>Tu negocio</b>
          <span>responde al momento · también a las 23:40</span>
        </div>
      </div>
      <div className="lp-chat-body">
        <p className="lp-msg lp-msg-in">
          {copy.exampleMessage}
          <time>23:40</time>
        </p>
        <p className="lp-msg lp-msg-out">
          ¡Hola! Para {service} tengo el jueves a las 10:00 o a las 17:30.
          ¿Cuál te va mejor?
          <time>23:40</time>
        </p>
        <p className="lp-msg lp-msg-in">
          A las 17:30, perfecto
          <time>23:41</time>
        </p>
        <p className="lp-msg lp-msg-out">
          Hecho ✅ Te esperamos el jueves a las 17:30. Te recordaré la cita el
          día antes.
          <time>23:41</time>
        </p>
      </div>
      <figcaption className="lp-chat-foot">
        <span className="lp-ok">En tu agenda</span>
        <code>jue · 17:30 · reservada sin que cogieras el móvil</code>
      </figcaption>
    </figure>
  );
}

export function LandingPage({ copy }: { copy: SectorCopy }) {
  warnPending();
  const phone = isFilled(PHONE) ? PHONE : "";
  const email = isFilled(EMAIL) ? EMAIL : "";
  const showPrice = SHOW_PRICE && isFilled(PRICE_FROM);
  const problems = PROBLEM_POINTS.filter(isFilled);
  const faq = FAQ.filter((f) => isFilled(f.question) && isFilled(f.answer));
  const founders = FOUNDERS.filter((f) => isFilled(f.name));
  const [titleA, ...titleRest] = copy.title.split(". ");
  const titleB = titleRest.join(". ");

  return (
    <>
      <div className="lp">
        <CtaTracker />
        <a className="lp-skip" href="#contenido">
          Saltar al contenido
        </a>

        <div className="lp-dark">
          {/* Cabecera */}
          <header className="lp-nav">
            <div className="lp-nav-inner">
              <Link
                href="/"
                className="lp-logo"
                aria-label={`${BRAND} Reservas, inicio`}
              >
                <AnaxLogo className="lp-logo-svg" title="" />
                <span className="lp-product">Reservas</span>
              </Link>
              <nav className="lp-nav-actions" aria-label="Secciones">
                <a href="#como-funciona" className="lp-only-wide">
                  Cómo funciona
                </a>
                <a href="#incluye" className="lp-only-wide">
                  Qué incluye
                </a>
                <a href="#preguntas" className="lp-only-wide">
                  Preguntas
                </a>
                <a
                  className="lp-btn lp-btn-outline lp-btn-sm"
                  href={whatsappUrl()}
                  data-cta="header"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {/* Mismo bocadillo que la cabecera de ANAX Firma */}
                  <svg
                    viewBox="0 0 24 24"
                    width={18}
                    height={18}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z" />
                  </svg>
                  <span>Contactar</span>
                </a>
              </nav>
            </div>
          </header>

          <main id="contenido">
            {/* Hero */}
            <section className="lp-hero">
              <div className="lp-hero-text">
                <h1>
                  {titleA}.{titleB && <span> {titleB}</span>}
                </h1>
                <p className="lp-lead">{copy.subtitle}</p>
                <div className="lp-hero-ctas">
                  <div className="lp-cta-main">
                    <Link
                      className="lp-btn lp-btn-primary lp-btn-lg"
                      href={copy.demoHref}
                      data-cta="hero-demo"
                    >
                      Pruébalo ahora · sin registro{" "}
                      <ArrowRight size={18} aria-hidden />
                    </Link>
                    <small>
                      Reserva como un cliente y mira cómo le llega al negocio.
                      Tarda 1 minuto.
                    </small>
                  </div>
                  <a
                    className="lp-btn lp-btn-outline lp-btn-lg lp-only-mobile"
                    href="#video"
                    data-cta="hero-video"
                  >
                    <Play size={16} aria-hidden /> Ver vídeo (40 s)
                  </a>
                </div>
              </div>
              <HeroChat copy={copy} />
            </section>

            {/* Vídeo */}
            <section
              id="video"
              className="lp-stage"
              aria-label="Vídeo de presentación"
            >
              <LandingVideo />
              <div className="lp-after">
                <Link
                  className="lp-btn lp-btn-outline"
                  href={copy.demoHref}
                  data-cta="video-demo"
                >
                  Pruébalo tú en la demo <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </section>

            {/* El problema */}
            {problems.length > 0 && (
              <section
                className="lp-problem"
                aria-labelledby="lp-problem-title"
              >
                <h2 id="lp-problem-title">
                  Un mensaje que no contestas es una cita que no tienes.
                </h2>
                <ul>
                  {problems.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                  <li>
                    <b>Y tú, con las manos ocupadas.</b> Atendiendo a quien ya
                    está delante, que es lo que toca.
                  </li>
                </ul>
              </section>
            )}
          </main>
        </div>

        <div className="lp-light">
          {/* Cómo funciona: con los segundos de verdad */}
          <section
            className="lp-section"
            id="como-funciona"
            aria-labelledby="lp-how-title"
          >
            <h2 id="lp-how-title">Del WhatsApp a tu agenda en un minuto</h2>
            <p className="lp-intro">
              Tu cliente escribe como siempre. Tú no instalas nada en el móvil
              ni cambias de número.
            </p>
            <ol className="lp-timeline">
              <li>
                <time>00:00</time>
                <b>Tu cliente escribe</b>
                <p>Por ejemplo: «{copy.exampleMessage}»</p>
              </li>
              <li>
                <time>00:05</time>
                <b>El agente mira tu agenda real</b>
                <p>
                  Propone horas libres para {copy.services.join(", ")}…
                  respetando tus horarios y vacaciones.
                </p>
              </li>
              <li>
                <time>00:40</time>
                <b>Elige y queda reservada</b>
                <p>Le confirma la cita y le recuerda el día antes.</p>
              </li>
              <li>
                <time>00:41</time>
                <b>Aparece en tu panel</b>
                <p>Con los datos del cliente. Si hace falta una persona, te avisa.</p>
              </li>
            </ol>
          </section>

          {/* Qué incluye: cada cosa con un trocito real de la interfaz */}
          <section
            className="lp-section"
            id="incluye"
            aria-labelledby="lp-features-title"
          >
            <h2 id="lp-features-title">Todo tu negocio, en un solo sitio</h2>
            <div className="lp-samples">
              <article>
                <div className="lp-sample">
                  <span className="lp-bubble">¿Tenéis hueco el sábado?</span>
                  <span className="lp-bubble lp-bubble-out">
                    Sí: 10:00, 11:30 o 13:00
                  </span>
                </div>
                <h3>Reservas mientras trabajas</h3>
                <p>
                  Tus clientes eligen servicio, día y hora por WhatsApp o desde
                  el móvil, a cualquier hora. Tú no tienes que contestar.
                </p>
              </article>
              <article>
                <div className="lp-sample">
                  <span className="lp-slot">
                    <time>09:00</time> Revisión · confirmada
                  </span>
                  <span className="lp-slot lp-slot-off">
                    <time>14:00</time> Bloqueado · vacaciones
                  </span>
                </div>
                <h3>Tu agenda, sin papeles</h3>
                <p>
                  Tu día y tu semana de un vistazo. Bloquea vacaciones u horas
                  libres y el agente lo respeta.
                </p>
              </article>
              <article>
                <div className="lp-sample">
                  <span className="lp-card-mini">
                    <b>Marta Puig</b>
                    <small>6 citas · última hace 3 semanas · prefiere tardes</small>
                  </span>
                </div>
                <h3>Cada cliente, controlado</h3>
                <p>
                  Historial de citas y notas de cada cliente. Lo encuentras al
                  momento.
                </p>
              </article>
              <article>
                <div className="lp-sample">
                  <span className="lp-stat">
                    <b>38</b>
                    <small>citas este mes</small>
                  </span>
                  <span className="lp-stat">
                    <b>2</b>
                    <small>ausencias</small>
                  </span>
                  <span className="lp-stat">
                    <b>12 h</b>
                    <small>sin coger el teléfono</small>
                  </span>
                </div>
                <h3>Sabes cómo va tu negocio</h3>
                <p>
                  Citas, ausencias y servicios más pedidos, explicado claro, sin
                  gráficos raros.
                </p>
              </article>
            </div>
          </section>

          {/* Oferta de lanzamiento */}
          <section
            id="oferta"
            className="lp-section"
            aria-labelledby="lp-offer-title"
          >
            <div className="lp-offer">
              <div>
                <span className="lp-badge">Oferta de lanzamiento</span>
                <h2 id="lp-offer-title">
                  Primeros {LAUNCH_SLOTS} negocios: instalación gratis y el
                  primer mes sin coste
                </h2>
                <p>
                  Estamos empezando y queremos hacerlo bien contigo. A cambio,
                  solo te pedimos tu opinión sincera.
                </p>
                {showPrice && (
                  <p className="lp-price">
                    Después del mes de prueba,{" "}
                    <strong>{PRICE_FROM} €/mes</strong> (precio de lanzamiento).
                    La instalación, normalmente de {INSTALL_PRICE} €, te sale
                    gratis. Sin permanencia.
                  </p>
                )}
              </div>
              <a
                className="lp-btn lp-btn-primary lp-btn-lg"
                href={whatsappUrl(
                  "Hola, quiero una plaza de la oferta de lanzamiento de ANAX para mi negocio",
                )}
                data-cta="oferta"
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={20} /> Quiero una plaza
              </a>
            </div>
          </section>

          {/* Quiénes somos */}
          <section className="lp-section lp-team-section" aria-labelledby="lp-team-title">
            <div>
              <h2 id="lp-team-title">
                Detrás de esto hay personas, no un call center
              </h2>
              {founders.length > 0 && (
                <p className="lp-intro">
                  Somos {joinNames(founders.map((f) => f.name))}, de {CITY}.
                  Desarrollamos nosotros mismos el producto, te lo instalamos y
                  nos tienes a un mensaje de distancia.
                </p>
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
            </div>
            {founders.length > 0 && (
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
            )}
          </section>

          {/* Preguntas */}
          {faq.length > 0 && (
            <section
              className="lp-section"
              id="preguntas"
              aria-labelledby="lp-faq-title"
            >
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
        </div>

        <div className="lp-dark lp-end">
          {/* Contacto */}
          <section
            id="contacto"
            className="lp-final"
            aria-labelledby="lp-final-title"
          >
            <h2 id="lp-final-title">¿Lo vemos funcionando en tu negocio?</h2>
            <p>
              Te lo enseñamos con tus servicios y tus horarios. Sin compromiso.
            </p>
            <div className="lp-contact-card">
              <aside className="lp-contact-aside">
                <h3>Qué pasa cuando nos escribes</h3>
                <ol className="lp-contact-steps">
                  <li>
                    <strong>Te llamamos hoy mismo</strong>
                    <span>Para conocer tu negocio y cómo trabajas.</span>
                  </li>
                  <li>
                    <strong>Lo preparamos con tus datos</strong>
                    <span>Servicios, precios, horarios y equipo.</span>
                  </li>
                  <li>
                    <strong>Lo pruebas un mes gratis</strong>
                    <span>Sin permanencia. Si no te convence, lo dejas.</span>
                  </li>
                </ol>
                <div className="lp-contact-direct">
                  <span>¿Prefieres hablar ya?</span>
                  <a
                    href={whatsappUrl()}
                    data-cta="formulario-aside-whatsapp"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon size={16} /> Escríbenos por WhatsApp
                  </a>
                  {phone && (
                    <a href={`tel:${phone.replace(/\s/g, "")}`}>
                      <Phone size={16} aria-hidden /> {phone}
                    </a>
                  )}
                </div>
              </aside>
              <div className="lp-contact-form">
                <ContactForm origin="contacto" />
              </div>
            </div>
            <Link
              className="lp-btn lp-btn-outline lp-btn-lg lp-final-demo"
              href={copy.demoHref}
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

          {/* Pie */}
          <footer className="lp-footer">
            <div className="lp-footer-top">
              <div className="lp-footer-brand">
                <Link
                  href="/"
                  className="lp-logo"
                  aria-label={`${BRAND} Reservas, inicio`}
                >
                  <AnaxLogo className="lp-logo-svg" title="" />
                  <span className="lp-product">Reservas</span>
                </Link>
                <p>
                  Un agente de WhatsApp que atiende y reserva por ti, con tu
                  agenda en un panel. Software para pequeños negocios.
                </p>
                <a
                  className="lp-btn lp-btn-outline lp-btn-sm"
                  href={whatsappUrl()}
                  data-cta="footer"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon size={16} /> Contactar
                </a>
              </div>
              <nav className="lp-footer-col" aria-label="Producto">
                <h2>Producto</h2>
                <ul>
                  <li>
                    <a href="#como-funciona">Cómo funciona</a>
                  </li>
                  <li>
                    <a href="#incluye">Qué incluye</a>
                  </li>
                  <li>
                    <a href="#oferta">Precio y oferta</a>
                  </li>
                  {faq.length > 0 && (
                    <li>
                      <a href="#preguntas">Preguntas frecuentes</a>
                    </li>
                  )}
                  <li>
                    <Link href={copy.demoHref} data-cta="footer-demo">
                      Probar la demo
                    </Link>
                  </li>
                </ul>
              </nav>
              <div className="lp-footer-col">
                <h2>Contacto</h2>
                <ul>
                  <li>
                    <a
                      href={whatsappUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <WhatsAppIcon size={15} /> WhatsApp
                    </a>
                  </li>
                  {phone && (
                    <li>
                      <a href={`tel:${phone.replace(/\s/g, "")}`}>
                        <Phone size={15} aria-hidden /> {phone}
                      </a>
                    </li>
                  )}
                  {email && (
                    <li>
                      <a href={`mailto:${email}`}>
                        <Mail size={15} aria-hidden /> {email}
                      </a>
                    </li>
                  )}
                  <li>
                    <span>
                      <MapPin size={15} aria-hidden /> {CITY}
                    </span>
                  </li>
                </ul>
              </div>
              <div className="lp-footer-col">
                <h2>Más de {BRAND}</h2>
                <ul>
                  <li>
                    <a
                      href="https://anly-consentimientos.xclcwq.easypanel.host/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ANAX Firma
                    </a>
                    <small>Consentimientos digitales</small>
                  </li>
                  <li>
                    <a
                      href={whatsappUrl(
                        "Hola, me interesa un software a medida o una automatización para mi negocio",
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Software a medida
                    </a>
                    <small>Automatizaciones para tu negocio</small>
                  </li>
                </ul>
              </div>
            </div>
            <div className="lp-footer-bottom">
              <span>
                © {new Date().getFullYear()} {BRAND}. Hecho en {CITY}.
              </span>
              <nav className="lp-footer-legal" aria-label="Información legal">
                {LEGAL_LINKS.map((l) => (
                  <a key={l.label} href={l.href}>
                    {l.label}
                  </a>
                ))}
              </nav>
            </div>
          </footer>
        </div>

        <FloatingDemo />
      </div>
    </>
  );
}
