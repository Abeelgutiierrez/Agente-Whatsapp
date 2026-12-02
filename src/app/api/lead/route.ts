import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { leadSchema } from "@/lib/lead";
import { leadEmailEnabled, sendLeadEmail } from "@/server/lead-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Contactos comerciales de la web. No se guardan en la base de la demo: llegan por
// correo con Resend (RESEND_API_KEY + RESEND_FROM, a anax.ai.tech@gmail.com o a
// LEAD_EMAIL_TO) y/o a LEAD_WEBHOOK_URL (por ejemplo, un webhook de n8n).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000)
    for (const [key, times] of hits)
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host"))
    return json({ error: "Envía el formulario desde la web." }, 403);
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  if (limited(ip))
    return json(
      {
        error:
          "Has enviado varios mensajes seguidos. Espera unos minutos y vuelve a intentarlo.",
      },
      429,
    );
  let lead;
  try {
    lead = leadSchema.parse(await request.json());
  } catch (error) {
    return json(
      {
        error:
          error instanceof ZodError
            ? error.issues.map((i) => i.message).join(" ")
            : "Revisa los datos del formulario.",
      },
      400,
    );
  }
  // Honeypot relleno: respondemos como si todo fuera bien y no reenviamos.
  if (lead.website) return json({ ok: true });
  const webhook = process.env.LEAD_WEBHOOK_URL;
  const email = leadEmailEnabled();
  if (!webhook && !email) {
    console.warn(
      "[lead] Sin RESEND_API_KEY/RESEND_FROM ni LEAD_WEBHOOK_URL: el contacto no se ha enviado.",
    );
    return json(
      {
        error:
          "Ahora mismo el formulario no está disponible. Escríbenos por WhatsApp y te respondemos hoy mismo.",
      },
      503,
    );
  }
  const { website: _honeypot, privacy, ...data } = lead;
  void _honeypot;
  // Correo (Resend) y webhook, los que estén configurados. Basta con que llegue uno.
  const deliveries: Promise<unknown>[] = [];
  if (email) deliveries.push(sendLeadEmail(data));
  if (webhook)
    deliveries.push(
      fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          privacyAccepted: privacy,
          receivedAt: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(8000),
      }).then((response) => {
        if (!response.ok) throw new Error(`Webhook HTTP ${response.status}`);
      }),
    );
  const results = await Promise.allSettled(deliveries);
  for (const r of results)
    if (r.status === "rejected")
      console.error(
        "[lead] Error al enviar el contacto:",
        r.reason instanceof Error ? r.reason.message : r.reason,
      );
  if (!results.some((r) => r.status === "fulfilled"))
    return json(
      {
        error:
          "No hemos podido enviar tu mensaje. Escríbenos por WhatsApp y te respondemos hoy mismo.",
      },
      502,
    );
  return json({ ok: true });
}
