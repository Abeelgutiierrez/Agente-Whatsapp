import { redirectTo } from "@/server/redirect";
import { METRICS_COOKIE } from "@/server/metrics-auth";

export async function POST() {
  const response = redirectTo("/metricas");
  response.cookies.delete(METRICS_COOKIE);
  return response;
}
