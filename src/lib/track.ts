// Punto único de analítica. Los pasos de /diagnostico (v2) y /diagnostico-old (v1)
// («diagnostico-v2:…» y «diagnostico:…») se
// guardan en nuestro propio servidor para el panel /metricas: anónimos (un id
// aleatorio por navegador), sin cookies de terceros ni datos personales.
// El resto de CTA (data-cta) no se envía a ningún sitio todavía.
const VISITOR_KEY = "anax-visitante";
const SOURCE_KEY = "anax-origen";

function store() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function visitorId() {
  const s = store();
  let id = s?.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    s?.setItem(VISITOR_KEY, id);
  }
  return id;
}
/** Campaña y origen del primer contacto (utm_campaign / utm_source). */
function attribution(): { campaign?: string; source?: string } {
  const s = store();
  const saved = s?.getItem(SOURCE_KEY);
  if (saved) return JSON.parse(saved);
  const q = new URLSearchParams(window.location.search);
  const value = {
    campaign: q.get("utm_campaign") || undefined,
    source:
      q.get("utm_source") ||
      (/\bInstagram\b/i.test(navigator.userAgent) ? "instagram" : undefined),
  };
  s?.setItem(SOURCE_KEY, JSON.stringify(value));
  return value;
}

export function trackEvent(
  id: string,
  detail?: Record<string, string | number>,
): void {
  if (typeof window === "undefined" || !/^diagnostico(-v2)?:/.test(id)) return;
  try {
    const body = JSON.stringify({
      visitor: visitorId(),
      event: id,
      detail,
      ...attribution(),
    });
    const sent =
      typeof navigator.sendBeacon === "function" &&
      navigator.sendBeacon(
        "/api/funnel",
        new Blob([body], { type: "text/plain" }),
      );
    if (!sent)
      void fetch("/api/funnel", {
        method: "POST",
        body,
        keepalive: true,
      }).catch(() => {});
  } catch {
    // La analítica nunca debe romper la página.
  }
}
