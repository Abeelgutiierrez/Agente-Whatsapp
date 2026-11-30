import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { leadSchema } from "@/lib/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Contactos comerciales de la web. No se guardan en la base de la demo:
// se reenvían a LEAD_WEBHOOK_URL (por ejemplo, un webhook de n8n).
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
  if (!webhook) {
    console.warn(
      "[lead] LEAD_WEBHOOK_URL no está configurada: el contacto no se ha reenviado.",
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
  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        privacyAccepted: privacy,
        receivedAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    console.error(
      "[lead] Error al reenviar al webhook:",
      error instanceof Error ? error.message : error,
    );
    return json(
      {
        error:
          "No hemos podido enviar tu mensaje. Escríbenos por WhatsApp y te respondemos hoy mismo.",
      },
      502,
    );
  }
  return json({ ok: true });
}
