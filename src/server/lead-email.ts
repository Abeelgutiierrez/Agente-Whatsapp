import type { Lead } from "@/lib/lead";

// Aviso por correo de cada contacto de la web, con Resend (igual que ANAX Firma).
// Basta con RESEND_API_KEY. RESEND_FROM es el remitente (una dirección del
// dominio verificado en Resend, p. ej. «ANAX <hola@tudominio.com>»); sin él se usa
// onboarding@resend.dev, que Resend deja usar sin dominio propio pero solo para
// enviar al correo con el que se creó la cuenta. LEAD_EMAIL_TO cambia el destino.
export const DEFAULT_LEAD_EMAIL = "anax.ai.tech@gmail.com";

const CALLBACK_LABEL = {
  ahora: "Ahora mismo",
  mañana: "Por la mañana",
  tarde: "Por la tarde",
} as const;

export const RESEND_TEST_SENDER = "onboarding@resend.dev";
export const leadEmailEnabled = () => Boolean(process.env.RESEND_API_KEY);

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/** Enlace para abrir WhatsApp con el contacto (añade el 34 si es un número español). */
function whatsappLink(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9) digits = `34${digits}`;
  return `https://wa.me/${digits}`;
}

/** Remitente: «ANAX · Web» con la dirección verificada de RESEND_FROM. */
function sender() {
  const from = process.env.RESEND_FROM || RESEND_TEST_SENDER;
  const address = (/<([^>]+)>/.exec(from)?.[1] || from).trim();
  return `ANAX · Web <${address}>`;
}

export function leadEmail(lead: Omit<Lead, "website" | "privacy">) {
  const when = new Date().toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  });
  const rows: [string, string][] = [
    ["Nombre", lead.name],
    ["Negocio", lead.business],
    ["Tipo", lead.type],
    ["Teléfono", lead.phone],
    ...(lead.callback
      ? ([["Llamar", CALLBACK_LABEL[lead.callback]]] as [string, string][])
      : []),
    ["Mensaje", lead.message || "—"],
    ["Botón", lead.origin],
    ["Página", lead.page || "/"],
    ["Recibido", when],
  ];
  // Si pide que le llamemos ya, que se vea en la bandeja: hay que llamar en minutos.
  const subject =
    lead.callback === "ahora"
      ? `LLAMAR AHORA: ${lead.business} (${lead.type}) · ${lead.phone}`
      : `Nuevo contacto: ${lead.business} (${lead.type})`;
  const wa = whatsappLink(lead.phone);
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f2f3f5;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;color:#0e0f12">
<div style="max-width:560px;margin:0 auto;padding:28px 16px">
  <div style="background:#000;color:#fff;border-radius:16px 16px 0 0;padding:20px 24px">
    <div style="font-size:13px;color:#b4b8c1">ANAX · Reservas por WhatsApp</div>
    <div style="font-size:20px;font-weight:700;margin-top:4px">Nuevo contacto desde la web</div>
  </div>
  <div style="background:#fff;border-radius:0 0 16px 16px;padding:8px 24px 24px">
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:10px 12px 10px 0;color:#4d515b;vertical-align:top;white-space:nowrap;border-bottom:1px solid #eceef2">${k}</td><td style="padding:10px 0;border-bottom:1px solid #eceef2;white-space:pre-wrap">${esc(v)}</td></tr>`,
        )
        .join("")}
    </table>
    <p style="margin:22px 0 0">
      <a href="${esc(wa)}" style="display:inline-block;background:#25d366;color:#04220f;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:999px">Escribirle por WhatsApp</a>
      <a href="tel:${esc(lead.phone.replace(/\s/g, ""))}" style="display:inline-block;margin-left:8px;color:#0e0f12;font-weight:600;padding:12px 6px">Llamar</a>
    </p>
    <p style="margin:18px 0 0;font-size:12px;color:#4d515b">Ha aceptado la política de privacidad y que le contactéis sobre este servicio.</p>
  </div>
</div></body></html>`;
  const text = [
    "Nuevo contacto desde la web de ANAX",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `WhatsApp: ${wa}`,
  ].join("\n");
  return { subject, html, text };
}

export async function sendLeadEmail(lead: Omit<Lead, "website" | "privacy">) {
  const { subject, html, text } = leadEmail(lead);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: sender(),
      to: [process.env.LEAD_EMAIL_TO || DEFAULT_LEAD_EMAIL],
      subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok)
    throw new Error(
      `Resend ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
}
