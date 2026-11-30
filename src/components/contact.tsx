"use client";
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useState,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Loader2, X } from "lucide-react";
import { BUSINESS_TYPES, LEGAL_LINKS } from "@/config/site";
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
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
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
        <label>
          Nombre *
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
          />
        </label>
        <label>
          Nombre del negocio *
          <input
            name="business"
            required
            minLength={2}
            maxLength={120}
            autoComplete="organization"
          />
        </label>
        <label>
          Tipo de negocio
          <select name="type" defaultValue={BUSINESS_TYPES[0]}>
            {BUSINESS_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Teléfono *
          <input
            name="phone"
            type="tel"
            required
            inputMode="tel"
            pattern="[0-9+()\s-]{9,22}"
            maxLength={30}
            autoComplete="tel"
          />
        </label>
      </div>
      <label>
        Mensaje (opcional)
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
        <p className="cf-error" role="alert">
          {error}
        </p>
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
          "Quiero que me contactéis"
        )}
      </button>
      <p className="cf-note">
        Sin compromiso. Solo usamos tus datos para contactarte.
      </p>
    </form>
  );
}

const ContactContext = createContext<(origin: string) => void>(() => {});
/** Abre el formulario de contacto en un modal desde cualquier componente. */
export const useContact = () => useContext(ContactContext);

export function ContactProvider({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState<string | null>(null);
  const open = useCallback((from: string) => {
    trackEvent(`contacto-abierto:${from}`);
    setOrigin(from);
  }, []);
  return (
    <ContactContext.Provider value={open}>
      {children}
      <Dialog.Root
        open={origin !== null}
        onOpenChange={(value) => !value && setOrigin(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="cf-overlay" />
          <Dialog.Content className="cf-modal">
            <div className="cf-modal-head">
              <div>
                <Dialog.Title>¿Hablamos?</Dialog.Title>
                <Dialog.Description>
                  Déjanos tus datos y te lo enseñamos con tus servicios y tus
                  horarios. Sin compromiso.
                </Dialog.Description>
              </div>
              <Dialog.Close className="cf-close" aria-label="Cerrar">
                <X size={18} />
              </Dialog.Close>
            </div>
            {origin !== null && <ContactForm origin={origin} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ContactContext.Provider>
  );
}

/** Botón que abre el modal de contacto. */
export function ContactButton({
  origin,
  className,
  children,
}: {
  origin: string;
  className?: string;
  children: ReactNode;
}) {
  const open = useContact();
  return (
    <button
      type="button"
      className={className}
      data-cta={origin}
      onClick={() => open(origin)}
    >
      {children}
    </button>
  );
}
