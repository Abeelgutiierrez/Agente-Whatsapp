import { createHash, timingSafeEqual } from "node:crypto";

// Acceso al panel /metricas: contraseña en METRICS_PASSWORD (Easypanel).
// La cookie guarda un hash de la contraseña, no la contraseña: si se cambia,
// todas las sesiones abiertas caducan.
export const METRICS_COOKIE = "anax_metricas";
export const metricsPassword = () => process.env.METRICS_PASSWORD || "";
const token = (password: string) =>
  createHash("sha256").update(`anax-metricas:${password}`).digest("hex");

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function checkPassword(candidate: string) {
  const password = metricsPassword();
  return Boolean(password) && same(token(candidate), token(password));
}
export function sessionToken() {
  return token(metricsPassword());
}
export function isSignedIn(cookie: string | undefined) {
  const password = metricsPassword();
  return Boolean(password && cookie) && same(cookie!, token(password));
}
