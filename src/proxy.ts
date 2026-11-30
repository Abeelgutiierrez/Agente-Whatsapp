import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const DEMO_COOKIE = "demo_sid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Da a cada visitante de la demo su propia sesión (cookie demo_sid, 24 h).
// La cookie se fija al abrir /demo, antes de que la página llame a la API.
export function proxy(request: NextRequest) {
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
  matcher: ["/demo", "/api/((?!lead).*)"],
};
