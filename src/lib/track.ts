// Punto único para conectar analítica (GA4, Plausible, Meta…).
// Cada CTA lleva data-cta="<id>"; CtaTracker llama aquí al pulsarlo.
export function trackEvent(id: string): void {
  void id; // Sin analítica todavía: no hace nada.
}
