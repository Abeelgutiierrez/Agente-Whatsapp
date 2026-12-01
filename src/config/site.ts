// ─────────────────────────────────────────────────────────────
// Datos de ANA que se muestran en la web.
// Todo lo que va entre [CORCHETES] está PENDIENTE DE RELLENAR.
// Editar solo este archivo (y sectors.ts para el copy por sector).
// ─────────────────────────────────────────────────────────────

/** true si el texto ya no contiene ningún [PLACEHOLDER]. */
export const isFilled = (value: string) => !/\[[^\]]+\]/.test(value);

export const BRAND = "ANA";
export const PRODUCT_NAME = "[NOMBRE_PRODUCTO]";
export const CITY = "Terrassa e Igualada";

/** WhatsApp de contacto comercial (con prefijo de país, sin espacios ni +). */
export const WHATSAPP_NUMBER = "34640741808";
/** Enlace a WhatsApp con un mensaje ya escrito. */
export const whatsappUrl = (text = `Hola, me interesa ANA para mi negocio`) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

export const PHONE = "640 741 808";
export const EMAIL = "[EMAIL]";

/** Precio mensual "desde". Se oculta si SHOW_PRICE es false o si sigue sin rellenar. */
export const PRICE_FROM = "[XX]";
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
  "Cada llamada que no coges es una cita que se va a otro sitio.",
  "[X] de cada [Y] clientes no vuelven a llamar si no les contestas. [DATO_PENDIENTE]",
  "Una cita perdida al día son ~[X] € al mes. [DATO_PENDIENTE]",
];

/** Preguntas frecuentes. Respuestas pendientes de redactar por el equipo. */
export const FAQ: { question: string; answer: string }[] = [
  {
    question: "¿Tengo que cambiar mi número de WhatsApp?",
    answer: "[RESPUESTA]",
  },
  { question: "¿Cuánto cuesta?", answer: "[RESPUESTA]" },
  {
    question: "¿Cuánto se tarda en tenerlo funcionando?",
    answer: "[RESPUESTA]",
  },
  {
    question: "¿Qué pasa si un cliente pregunta algo que el agente no sabe?",
    answer: "[RESPUESTA]",
  },
  {
    question: "¿Puedo seguir cogiendo citas yo a mano?",
    answer: "[RESPUESTA]",
  },
  {
    question: "¿Qué pasa con los datos de mis clientes (RGPD)?",
    answer: "[RESPUESTA]",
  },
  { question: "¿Hay permanencia?", answer: "[RESPUESTA]" },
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
