import { NextRequest, NextResponse } from "next/server";
import { METRICS_COOKIE } from "@/server/metrics-auth";

export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(
    new URL("/metricas", request.url),
    303,
  );
  response.cookies.delete(METRICS_COOKIE);
  return response;
}
