import type { Metadata } from "next";
import Link from "next/link";
import { Monograma, Producto } from "@/components/marca";
import "./landing.css";

export const metadata: Metadata = {
  title: { absolute: "Reservas · Citas por WhatsApp y agenda del día" },
  description:
    "Tus clientes reservan solos por WhatsApp y tú ves tu día, tus clientes y tus horarios en un único panel sencillo.",
};

const features = [
  {
    title: "Reservas por WhatsApp",
    text: "Tus clientes eligen servicio, día y hora desde el móvil, a cualquier hora. Sin llamadas ni esperas.",
  },
  {
    title: "Agenda y horarios",
    text: "Ves tu día y tu semana de un vistazo. Marcas horarios, vacaciones y huecos libres en un momento.",
  },
  {
    title: "Tus clientes",
    text: "Cada cliente con su historial de citas y sus notas. Encuentras a quien buscas en segundos.",
  },
  {
    title: "Cómo va tu negocio",
    text: "Citas, ausencias y servicios más pedidos, explicados en lenguaje claro para decidir mejor.",
  },
];

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-bar">
        <Monograma className="lp-mono" title="ΛИΛ" />
        <Link className="lp-btn ghost" href="/demo">
          Ver demo
        </Link>
      </header>

      <main>
        <section className="lp-hero">
          <div>
            <Producto />
            <h1>Tus clientes reservan por WhatsApp. Tú ves tu día entero.</h1>
            <p>
              Un panel sencillo donde la agenda, los clientes y los horarios
              están siempre a mano, y las citas llegan solas.
            </p>
            <div className="lp-cta-row">
              <Link className="lp-btn" href="/demo">
                Probar la demo
              </Link>
              <small>Gratis y sin registro. Datos de ejemplo.</small>
            </div>
          </div>

          {/* El gesto del producto: un mensaje que acaba en una cita en la agenda. */}
          <figure className="lp-chat" aria-hidden="true">
            <div className="lp-msg in">Hola, ¿tenéis hueco el jueves por la tarde?</div>
            <div className="lp-msg out">Sí: jueves a las 17:30 con Laura. ¿Te la reservo?</div>
            <div className="lp-msg in">Perfecto, gracias</div>
            <div className="lp-agenda">
              <span className="lp-time">17:30</span>
              <span className="lp-line" />
              <span className="lp-booked">Fisioterapia · confirmada</span>
            </div>
          </figure>
        </section>

        <section className="lp-features" aria-label="Qué incluye">
          {features.map(({ title, text }) => (
            <article key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="lp-footer">
        <Monograma className="sello-mono" title="ΛИΛ" />
      </footer>
    </div>
  );
}
