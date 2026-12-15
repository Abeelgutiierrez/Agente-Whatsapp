import { NextRequest, NextResponse } from "next/server";
import {
  METRICS_COOKIE,
  checkPassword,
  sessionToken,
} from "@/server/metrics-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Como mucho 10 intentos cada 15 minutos por IP.
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, number[]>();

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  const back = (query: string) =>
    NextResponse.redirect(new URL(`/metricas${query}`, request.url), 303);
  if (recent.length >= 10) return back("?error=espera");
  const form = await request.formData().catch(() => null);
  const password = String(form?.get("password") || "");
  if (!checkPassword(password)) {
    recent.push(now);
    attempts.set(ip, recent);
    return back("?error=1");
  }
  attempts.delete(ip);
  const response = back("");
  const https =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  response.cookies.set({
    name: METRICS_COOKIE,
    value: sessionToken(),
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && https,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
