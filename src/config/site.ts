// ─────────────────────────────────────────────────────────────
// Datos de ANA que se muestran en la web.
// Todo lo que va entre [CORCHETES] está PENDIENTE DE RELLENAR.
// Editar solo este archivo (y sectors.ts para el copy por sector).
// ─────────────────────────────────────────────────────────────

export const BRAND = "ANA";
export const PRODUCT_NAME = "[NOMBRE_PRODUCTO]";
export const CITY = "Terrassa";

/** Número del agente de WhatsApp de demostración (para "Pruébalo por WhatsApp"). */
export const WHATSAPP_AGENT_URL =
  "https://wa.me/[NUMERO_AGENTE]?text=Hola,%20quiero%20reservar%20una%20cita";

/** Número de contacto comercial (para "Hablemos", "Quiero una plaza", botón flotante...). */
export const WHATSAPP_CONTACT_URL = `https://wa.me/[NUMERO_CONTACTO]?text=Hola,%20me%20interesa%20${encodeURIComponent(PRODUCT_NAME)}%20para%20mi%20negocio`;

export const PHONE = "[TELEFONO]";
export const EMAIL = "[EMAIL]";

/** Precio mensual "desde". Si SHOW_PRICE es false, la línea de precio no se muestra. */
export const PRICE_FROM = "[XX]";
export const SHOW_PRICE = true;

/** Plazas de la oferta de lanzamiento. */
export const LAUNCH_SLOTS = 10;

export type Founder = { name: string; role: string; photo: string };
/** Si la foto no existe en /public, se muestra un avatar con las iniciales. */
export const FOUNDERS: Founder[] = [
  { name: "Alejandro", role: "[ROL]", photo: "/team/alejandro.jpg" },
  { name: "[SOCIO]", role: "[ROL]", photo: "/team/socio.jpg" },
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
