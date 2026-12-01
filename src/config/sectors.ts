// Copy de la landing por sector. "/" usa `general`; cada sector tiene su ruta.
// Para añadir un sector: crear una entrada aquí y una carpeta
// src/app/<slug>/page.tsx igual que las existentes.
import { CITY } from "./site";

export type SectorCopy = {
  slug: string;
  /** Nombre en plural para textos ("clínicas"). Vacío en la genérica. */
  sector: string;
  title: string;
  subtitle: string;
  seoTitle: string;
  seoDescription: string;
  /** Mensaje de ejemplo del cliente en "Cómo funciona". */
  exampleMessage: string;
  /** Ejemplos de servicios que se citan en "Cómo funciona". */
  services: string[];
  /** Enlace a la demo, con el tipo de negocio ya elegido. */
  demoHref: string;
};

const title = "Menos mensajes que contestar. Más tiempo para tus clientes.";

export const SECTORS = {
  general: {
    demoHref: "/demo",
    slug: "",
    sector: "",
    title,
    subtitle:
      "Tus clientes reservan solos por WhatsApp, a cualquier hora. Tú lo ves todo en un panel: agenda, clientes y horarios. Pensado para clínicas, talleres, peluquerías y centros de estética.",
    seoTitle: `Reservas por WhatsApp para pequeños negocios en ${CITY} | ANAX`,
    seoDescription: `Tus clientes reservan solos por WhatsApp y tú lo ves todo en un panel. Para clínicas, talleres, peluquerías y centros de estética de ${CITY}.`,
    exampleMessage: "Hola, ¿tenéis hueco esta semana?",
    services: ["una revisión", "un corte", "una sesión"],
  },
  clinicas: {
    demoHref: "/demo?sector=clinica",
    slug: "clinicas",
    sector: "clínicas",
    title,
    subtitle:
      "Tus pacientes reservan solos por WhatsApp, a cualquier hora, mientras tú atiendes en consulta. Tú lo ves todo en un panel: agenda, pacientes y horarios. Pensado para clínicas de fisioterapia, podología, dental y centros de salud.",
    seoTitle: `Reservas por WhatsApp para clínicas en ${CITY} | ANAX`,
    seoDescription: `Tus pacientes piden cita por WhatsApp a cualquier hora y tú lo ves en tu agenda. Para clínicas de ${CITY} y alrededores.`,
    exampleMessage: "Hola, ¿tenéis hueco para fisio el jueves?",
    services: ["fisioterapia", "podología", "una primera visita"],
  },
  talleres: {
    demoHref: "/demo?sector=taller",
    slug: "talleres",
    sector: "talleres",
    title,
    subtitle:
      "Tus clientes piden cita por WhatsApp, a cualquier hora, sin interrumpirte con las manos en el motor. Tú lo ves todo en un panel: agenda, clientes y horarios. Pensado para talleres mecánicos, de neumáticos y de chapa y pintura.",
    seoTitle: `Reservas por WhatsApp para talleres en ${CITY} | ANAX`,
    seoDescription: `Tus clientes piden cita para el coche por WhatsApp y tú la ves en tu agenda. Para talleres de ${CITY} y alrededores.`,
    exampleMessage: "Hola, ¿podéis cambiarme el aceite esta semana?",
    services: ["un cambio de aceite", "la pre-ITV", "un cambio de neumáticos"],
  },
  peluquerias: {
    demoHref: "/demo?sector=peluqueria",
    slug: "peluquerias",
    sector: "peluquerías",
    title,
    subtitle:
      "Tus clientas y clientes reservan solos por WhatsApp, a cualquier hora, mientras tú estás con las tijeras. Tú lo ves todo en un panel: agenda, clientes y horarios. Pensado para peluquerías, barberías y centros de estética.",
    seoTitle: `Reservas por WhatsApp para peluquerías y estética en ${CITY} | ANAX`,
    seoDescription: `Tus clientes reservan corte, color o tratamiento por WhatsApp y tú lo ves en tu agenda. Para peluquerías y centros de estética de ${CITY}.`,
    exampleMessage: "Hola, ¿tenéis hueco para corte y color el sábado?",
    services: ["un corte", "color", "una limpieza facial"],
  },
} satisfies Record<string, SectorCopy>;
