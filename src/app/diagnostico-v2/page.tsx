import type { Metadata } from "next";
import { StoryDemo } from "@/components/story-demo";
import type { Sector } from "@/domain/types";
import "../story.css";

// Versión 2 para anuncios: continúa el reel tal cual («Pruébalo con el nombre
// de tu negocio» → «Crear mi demo»), demo directa más corta y formulario.
// Oculta y sin indexar, como /diagnostico; se compara con ella en /metricas.
export const metadata: Metadata = {
  title: "Pruébalo con el nombre de tu negocio · ANAX",
  description:
    "Mira en 1 minuto cómo tu asistente contesta el WhatsApp de noche y te deja la cita en la agenda, con el nombre de tu negocio.",
  robots: { index: false, follow: false },
};

const SECTORS: Sector[] = ["clinica", "peluqueria", "taller", "otro"];

export default async function DiagnosticoV2({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const raw = params.sector;
  const sector = (Array.isArray(raw) ? raw[0] : raw) as Sector | undefined;
  return (
    <StoryDemo
      variant="v2"
      initialSector={sector && SECTORS.includes(sector) ? sector : undefined}
    />
  );
}
