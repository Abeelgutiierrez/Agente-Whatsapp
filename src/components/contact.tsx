"use client";
import { useId, useState } from "react";
import { ArrowRight, Check, Loader2, Lock } from "lucide-react";
import { BUSINESS_TYPES, LEGAL_LINKS, whatsappUrl } from "@/config/site";
import { WhatsAppIcon } from "./whatsapp-icon";
import { trackEvent } from "@/lib/track";

type Status = "idle" | "sending" | "sent" | "error";
const privacyHref =
  LEGAL_LINKS.find((l) => l.label === "Privacidad")?.href || "#";

/** Formulario de contacto comercial. Envía a /api/lead. */
export function ContactForm({
  origin,
  onSent,
}: {
  origin: string;
  onSent?: () => void;
}) {
  const id = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  // Si el formulario no se puede enviar, se ofrece mandarlo por WhatsApp.
  const [fallback, setFallback] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFallback(
      whatsappUrl(
        [
          `Hola, soy ${form.get("name")} de ${form.get("business")} (${form.get("type")}).`,
          `Mi teléfono es ${form.get("phone")}.`,
          String(form.get("message") || "").trim(),
        ]
          .filter(Boolean)
          .join(" "),
      ),
    );
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          business: form.get("business"),
          type: form.get("type"),
          phone: form.get("phone"),
          message: form.get("message") || "",
          privacy: form.get("privacy") === "on",
          website: form.get("website") || "",
          origin,
          page: window.location.pathname,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          data.error ||
            "No hemos podido enviar tu mensaje. Inténtalo de nuevo.",
        );
      trackEvent(`contacto-enviado:${origin}`);
      setStatus("sent");
      onSent?.();
    } catch (e) {
      setError((e as Error).message);
      setStatus("error");
    }
  }
  if (status === "sent")
    return (
      <div className="cf-success" role="status">
        <span className="cf-success-icon">
          <Check size={26} aria-hidden />
        </span>
        <strong>Te escribimos hoy mismo</strong>
        <p>Gracias. Hemos recibido tus datos y te contactamos en breve.</p>
      </div>
    );
  return (
    <form className="cf" onSubmit={submit} noValidate={false}>
      <div className="cf-grid">
        <label className="cf-field">
          <span>
            Nombre <span className="cf-req">*</span>
          </span>
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            placeholder="Tu nombre"
          />
        </label>
        <label className="cf-field">
          <span>
            Teléfono <span className="cf-req">*</span>
          </span>
          <input
            name="phone"
            type="tel"
            required
            inputMode="tel"
            pattern="[0-9\s+\(\)\-]{9,22}"
            maxLength={30}
            autoComplete="tel"
            placeholder="600 000 000"
          />
        </label>
      </div>
      <label className="cf-field">
        <span>
          Nombre del negocio <span className="cf-req">*</span>
        </span>
        <input
          name="business"
          required
          minLength={2}
          maxLength={120}
          autoComplete="organization"
          placeholder="Ej. Clínica Sol"
        />
      </label>
      <fieldset className="cf-types">
        <legend>Tipo de negocio</legend>
        <div className="cf-chips">
          {BUSINESS_TYPES.map((t, i) => (
            <label key={t} className="cf-chip">
              <input
                type="radio"
                name="type"
                value={t}
                defaultChecked={i === 0}
              />
              <span>{t}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="cf-field">
        <span>
          Mensaje <span className="cf-optional">(opcional)</span>
        </span>
        <textarea
          name="message"
          rows={3}
          maxLength={1000}
          placeholder="Cuéntanos qué servicios ofreces o qué te gustaría automatizar."
        />
      </label>
      {/* Honeypot: invisible para personas, los bots lo rellenan. */}
      <div className="cf-hp" aria-hidden>
        <label htmlFor={`${id}-website`}>Web</label>
        <input
          id={`${id}-website`}
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label className="cf-check">
        <input type="checkbox" name="privacy" required />
        <span>
          Acepto la{" "}
          <a href={privacyHref} target="_blank" rel="noopener noreferrer">
            política de privacidad
          </a>{" "}
          y que me contactéis sobre este servicio. *
        </span>
      </label>
      {status === "error" && (
        <div className="cf-error" role="alert">
          <p>{error}</p>
          {fallback && (
            <a
              className="cf-whatsapp"
              href={fallback}
              target="_blank"
              rel="noopener noreferrer"
              data-cta="formulario-whatsapp"
            >
              <WhatsAppIcon size={16} /> Enviarlo por WhatsApp
            </a>
          )}
        </div>
      )}
      <button
        className="cf-submit"
        type="submit"
        disabled={status === "sending"}
        data-cta={`enviar-${origin}`}
      >
        {status === "sending" ? (
          <>
            <Loader2 size={18} className="cf-spin" aria-hidden /> Enviando…
          </>
        ) : (
          <>
            Quiero que me contactéis <ArrowRight size={18} aria-hidden />
          </>
        )}
      </button>
      <p className="cf-note">
        <Lock size={13} aria-hidden /> Sin compromiso. Solo usamos tus datos
        para contactarte.
      </p>
    </form>
  );
}
