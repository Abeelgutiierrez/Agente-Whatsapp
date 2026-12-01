// ─────────────────────────────────────────────────────────────
// Datos de ANAX que se muestran en la web.
// Todo lo que va entre [CORCHETES] está PENDIENTE DE RELLENAR.
// Editar solo este archivo (y sectors.ts para el copy por sector).
// ─────────────────────────────────────────────────────────────

/** true si el texto ya no contiene ningún [PLACEHOLDER]. */
export const isFilled = (value: string) => !/\[[^\]]+\]/.test(value);

export const BRAND = "ANAX";
export const PRODUCT_NAME = "[NOMBRE_PRODUCTO]";
export const CITY = "Terrassa e Igualada";

/** WhatsApp de contacto comercial (con prefijo de país, sin espacios ni +). */
export const WHATSAPP_NUMBER = "34640741808";
/** Enlace a WhatsApp con un mensaje ya escrito. */
export const whatsappUrl = (text = `Hola, me interesa ANAX para mi negocio`) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

export const PHONE = "640 741 808";
export const EMAIL = "[EMAIL]";

/** Cuota mensual de lanzamiento (10 primeros negocios). Se oculta si SHOW_PRICE es false. */
export const PRICE_FROM = "79";
/** Precio normal de la instalación (gratis para los 10 primeros). */
export const INSTALL_PRICE = "500";
export const SHOW_PRICE = true;

/** Plazas de la oferta de lanzamiento. */
export const LAUNCH_SLOTS = 10;

export type Founder = { name: string; role: string; photo: string };
/** Si la foto no existe en /public, se muestra un avatar con las iniciales.
 *  Los fundadores con el nombre sin rellenar no se muestran. */
export const FOUNDERS: Founder[] = [
  { name: "Alejandro Mora", role: "Cofundador", photo: "/team/alejandro.jpg" },
  { name: "Abel Gutierrez", role: "Cofundador", photo: "/team/abel.jpg" },
];

/** Franja "El problema". Las cifras se rellenan cuando las tengamos verificadas. */
export const PROBLEM_POINTS = [
  "Cada WhatsApp que tardas en contestar es una cita que se va a otro sitio.",
  "[X] de cada [Y] clientes no vuelven a llamar si no les contestas. [DATO_PENDIENTE]",
  "Una cita perdida al día son ~[X] € al mes. [DATO_PENDIENTE]",
];

/** Preguntas frecuentes (respuestas del equipo, revisadas). */
export const FAQ: { question: string; answer: string }[] = [
  {
    question: "¿Cuánto cuesta?",
    answer: `La instalación cuesta normalmente ${INSTALL_PRICE} €, pero para los ${LAUNCH_SLOTS} primeros negocios es gratis. La cuota es de ${PRICE_FROM} € al mes, precio de lanzamiento para esos ${LAUNCH_SLOTS} primeros. Y el primer mes es de prueba: no pagas nada.`,
  },
  {
    question: "¿Puedo probarlo antes de pagar?",
    answer:
      "Sí. El primer mes es gratis: lo usas con tus clientes de verdad y después decides si te quedas.",
  },
  {
    question: "¿Tengo que cambiar mi número de WhatsApp?",
    answer:
      "No. El agente trabaja con el número que ya usa tu negocio y no necesitas WhatsApp Business ni ninguna aplicación nueva.",
  },
  {
    question: "¿Atiende en catalán y en castellano?",
    answer:
      "Sí. El agente responde en catalán o en castellano, en el idioma en que le escriba cada cliente.",
  },
  {
    question: "¿Cuánto se tarda en tenerlo funcionando?",
    answer:
      "Alrededor de una semana. Nos cuentas tus servicios, precios y horarios, y nosotros lo dejamos todo configurado y probado.",
  },
  {
    question: "¿Qué pasa si un cliente pregunta algo que el agente no sabe?",
    answer:
      "No se lo inventa: le dice al cliente que lo pasa al equipo y te avisa en tu panel de que esa conversación necesita a una persona. Tú lees lo que ha escrito y le respondes.",
  },
  {
    question: "¿Puedo seguir cogiendo citas yo a mano?",
    answer:
      "Claro. Las citas que te piden por teléfono o en el mostrador las apuntas en el mismo panel con «Nueva cita», y el agente deja de ofrecer ese hueco.",
  },
  {
    question: "¿Funciona con la agenda o el programa que ya uso?",
    answer:
      "Se puede conectar el agente directamente a tu sistema actual, pero es un trabajo a medida que vemos contigo caso por caso. Si no, empiezas con el panel de ANAX, que ya incluye la agenda.",
  },
  {
    question: "¿Quién me ayuda si algo falla?",
    answer:
      "Nosotros, directamente. Tienes soporte 24/7: nos escribes por WhatsApp y lo resolvemos en remoto o, si hace falta, vamos a tu negocio.",
  },
  {
    question: "¿Hay permanencia?",
    answer: "No. Puedes darte de baja cuando quieras, sin penalizaciones.",
  },
];

/** Enlaces legales del pie. Cambiar "#" por la URL cuando existan las páginas. */
export const LEGAL_LINKS = [
  { label: "Aviso legal", href: "#" },
  { label: "Privacidad", href: "#" },
  { label: "Cookies", href: "#" },
];

/** URL pública de la web (para Open Graph). */
export const SITE_URL = "[URL_WEB]";

/** Tipos de negocio del formulario de contacto. */
export const BUSINESS_TYPES = [
  "Clínica",
  "Taller",
  "Peluquería / estética",
  "Otro",
] as const;

/** Lista de textos con placeholders pendientes (se avisa en desarrollo). */
export function pendingPlaceholders(): string[] {
  const values: [string, string][] = [
    ["PRODUCT_NAME", PRODUCT_NAME],
    ["PHONE", PHONE],
    ["EMAIL", EMAIL],
    ["PRICE_FROM", PRICE_FROM],
    ["SITE_URL", SITE_URL],
    ...FOUNDERS.flatMap((f, i): [string, string][] => [
      [`FOUNDERS[${i}].name`, f.name],
      [`FOUNDERS[${i}].role`, f.role],
    ]),
    ...PROBLEM_POINTS.map((p, i): [string, string] => [
      `PROBLEM_POINTS[${i}]`,
      p,
    ]),
    ...FAQ.map((f, i): [string, string] => [
      `FAQ[${i}] ${f.question}`,
      f.answer,
    ]),
    ...LEGAL_LINKS.map((l): [string, string] => [
      `LEGAL_LINKS ${l.label}`,
      l.href === "#" ? "[URL]" : l.href,
    ]),
  ];
  return values.filter(([, v]) => !isFilled(v)).map(([k]) => k);
}
