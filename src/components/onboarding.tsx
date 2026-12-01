"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { SECTOR_PRESETS } from "@/domain/sectors";
import type { Sector } from "@/domain/types";
import { api } from "@/lib/http";
import { trackEvent } from "@/lib/track";
import { AnaxLogo } from "./brand";
import { sectorIcons } from "./sector-icon";

// Pantalla previa a la demo: el visitante pone el nombre de su negocio (o usa
// el de prueba) y la demo se monta con sus datos y servicios de su sector.
export function Onboarding({
  initialSector = "clinica",
  onDone,
}: {
  initialSector?: Sector;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [sector, setSector] = useState<Sector>(initialSector);
  const [empty, setEmpty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function start(data: {
    name?: string;
    sector: Sector;
    empty?: boolean;
  }) {
    setError("");
    setBusy(data.name || "Clínica Armonía");
    try {
      await Promise.all([
        api("admin", { action: "personalize", data }),
        // Una pequeña pausa para que se note que se está preparando.
        new Promise((resolve) => setTimeout(resolve, 900)),
      ]);
      trackEvent(
        data.name
          ? `demo-personalizada:${data.sector}${data.empty ? ":vacia" : ""}`
          : "demo-negocio-prueba",
      );
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }
  const trimmed = name.trim();
  return (
    <div className="chooser onboarding">
      <header className="chooser-top">
        <Link
          href="/"
          className="chooser-logo"
          aria-label="ANAX Reservas, volver a la web"
        >
          <AnaxLogo title="" />
          <span>Reservas</span>
        </Link>
        <span className="chooser-chip">Demo interactiva</span>
      </header>
      <main className="chooser-main onboarding-main">
        {busy ? (
          <div className="onboarding-loading" role="status">
            <Loader2 size={34} className="cf-spin" aria-hidden />
            <p>
              Preparando la agenda de <strong>{busy}</strong>…
            </p>
          </div>
        ) : (
          <>
            <p className="chooser-kicker">Demo interactiva · 1 minuto</p>
            <h1>¿Cómo se llama tu negocio?</h1>
            <p className="chooser-lead">
              Montamos la demo con tu nombre y servicios de tu sector, para que
              veas cómo lo vivirían tus clientes.
            </p>
            <form
              className="onboarding-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (trimmed.length >= 2)
                  start({ name: trimmed, sector, empty });
              }}
            >
              <label className="onboarding-name">
                <span>Nombre del negocio</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`Por ejemplo: ${SECTOR_PRESETS[sector].example}`}
                  maxLength={60}
                  autoComplete="organization"
                  autoFocus
                />
              </label>
              <fieldset className="onboarding-sectors">
                <legend>¿A qué te dedicas?</legend>
                {(Object.keys(SECTOR_PRESETS) as Sector[]).map((id) => {
                  const Icon = sectorIcons[id];
                  return (
                    <label
                      key={id}
                      className={sector === id ? "is-selected" : ""}
                    >
                      <input
                        type="radio"
                        name="sector"
                        value={id}
                        checked={sector === id}
                        onChange={() => setSector(id)}
                      />
                      <Icon size={18} aria-hidden />
                      {SECTOR_PRESETS[id].label}
                    </label>
                  );
                })}
              </fieldset>
              <fieldset className="onboarding-start">
                <legend>¿Cómo quieres empezar?</legend>
                <label className={!empty ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="start"
                    checked={!empty}
                    onChange={() => setEmpty(false)}
                  />
                  <span>
                    <strong>Con datos de ejemplo</strong>
                    <small>
                      Ves el agente trabajando desde el primer minuto.
                    </small>
                  </span>
                </label>
                <label className={empty ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="start"
                    checked={empty}
                    onChange={() => setEmpty(true)}
                  />
                  <span>
                    <strong>Con la agenda vacía</strong>
                    <small>
                      Como el primer día: haces tú la primera reserva.
                    </small>
                  </span>
                </label>
              </fieldset>
              {error && (
                <p className="cf-error" role="alert">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="cf-submit onboarding-submit"
                disabled={trimmed.length < 2}
                data-cta="demo-crear"
              >
                Crear mi demo <ArrowRight size={18} aria-hidden />
              </button>
            </form>
            <button
              type="button"
              className="onboarding-skip"
              data-cta="demo-negocio-prueba"
              onClick={() => start({ sector: "clinica" })}
            >
              Prefiero ver un negocio de prueba
            </button>
            <p className="onboarding-note">
              El nombre solo se usa en tu demo y se borra en 24 h.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
