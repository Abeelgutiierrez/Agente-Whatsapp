import { NextRequest } from "next/server";
import { getMetrics } from "@/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Recibe los pasos de /diagnostico (navigator.sendBeacon). Anónimo: un id
// aleatorio por navegador, sin IP ni datos personales.
const VISITOR = /^[0-9a-f-]{36}$/i;
const EVENT = /^diagnostico(-v2)?:[a-z0-9ñ:-]{1,60}$/i;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 300;
const hits = new Map<string, number[]>();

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
const short = (v: unknown, max = 80) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host"))
    return new Response(null, { status: 403 });
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  if (limited(ip)) return new Response(null, { status: 429 });
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 2000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const visitor = short(body.visitor, 36);
  const event = short(body.event, 72);
  if (!visitor || !VISITOR.test(visitor) || !event || !EVENT.test(event))
    return new Response(null, { status: 400 });
  // Detalle: solo valores sencillos (rangos y cifras del diagnóstico).
  let detail: Record<string, string | number> | null = null;
  if (body.detail && typeof body.detail === "object") {
    detail = {};
    for (const [k, v] of Object.entries(body.detail).slice(0, 10))
      if (
        /^[a-z]{1,20}$/i.test(k) &&
        (typeof v === "number" || typeof v === "string")
      )
        detail[k] = typeof v === "string" ? v.slice(0, 40) : v;
  }
  getMetrics().record({
    visitor,
    event,
    detail,
    campaign: short(body.campaign),
    source: short(body.source),
  });
  return new Response(null, { status: 204 });
}
