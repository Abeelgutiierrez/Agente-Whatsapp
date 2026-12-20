import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const DEMO_COOKIE = "demo_sid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Portadas de la web: quien llega desde Instagram (navegador de la app, enlace
// con utm_source=instagram o desde instagram.com) va al diagnóstico para
// anuncios. Con ?web=1 se ve la portada igualmente.
const LANDINGS: Record<string, string | undefined> = {
  "/": undefined,
  "/clinicas": "clinica",
  "/talleres": "taller",
  "/peluquerias": "peluqueria",
};
function fromInstagram(request: NextRequest) {
  const ua = request.headers.get("user-agent") || "";
  const source = (
    request.nextUrl.searchParams.get("utm_source") || ""
  ).toLowerCase();
  const referer = request.headers.get("referer") || "";
  return (
    /\bInstagram\b/i.test(ua) ||
    source === "instagram" ||
    source === "ig" ||
    /^https?:\/\/([a-z0-9-]+\.)*instagram\.com\//i.test(referer)
  );
}

// La dirección pública (la que ve el visitante): detrás del proxy de Easypanel
// el servidor escucha en 0.0.0.0:3000, pero el dominio y el https llegan en
// las cabeceras X-Forwarded-Host / Host y X-Forwarded-Proto.
function publicUrl(request: NextRequest, target: URL) {
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0].trim() ||
    request.headers.get("host") ||
    target.host;
  const forwarded = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim();
  const proto =
    forwarded === "https" || forwarded === "http"
      ? forwarded
      : target.protocol.replace(":", "");
  return new URL(target.pathname + target.search, `${proto}://${host}`);
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // La antigua demo para anuncios ya no existe: los enlaces que circulen
  // (reels ya publicados) llegan al diagnóstico, con sus parámetros.
  // Y /diagnostico-v2 pasó a ser /diagnostico (la v1 está en /diagnostico-old).
  if (path === "/demo-interactiva" || path === "/diagnostico-v2") {
    const target = request.nextUrl.clone();
    target.pathname = "/diagnostico";
    target.searchParams.delete("gancho");
    return NextResponse.redirect(publicUrl(request, target), 308);
  }
  if (path in LANDINGS) {
    const params = request.nextUrl.searchParams;
    if (params.get("web") === "1" || !fromInstagram(request))
      return NextResponse.next();
    const target = request.nextUrl.clone();
    target.pathname = "/diagnostico";
    const sector = LANDINGS[path];
    if (sector && !params.has("sector"))
      target.searchParams.set("sector", sector);
    return NextResponse.redirect(publicUrl(request, target), 307);
  }
  return demoSession(request);
}

// Da a cada visitante de la demo su propia sesión (cookie demo_sid, 24 h).
// La cookie se fija al abrir /demo, antes de que la página llame a la API.
function demoSession(request: NextRequest) {
  const current = request.cookies.get(DEMO_COOKIE)?.value;
  if (current && UUID.test(current)) return NextResponse.next();
  const sid = crypto.randomUUID();
  const headers = new Headers(request.headers);
  const others = (request.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c && !c.startsWith(`${DEMO_COOKIE}=`));
  headers.set("cookie", [...others, `${DEMO_COOKIE}=${sid}`].join("; "));
  const response = NextResponse.next({ request: { headers } });
  const https =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  response.cookies.set({
    name: DEMO_COOKIE,
    value: sid,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && https,
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/clinicas",
    "/talleres",
    "/peluquerias",
    "/demo",
    "/demo-interactiva",
    "/diagnostico",
    "/diagnostico-v2",
    "/diagnostico-old",
    "/api/((?!lead|funnel|metricas).*)",
  ],
};
