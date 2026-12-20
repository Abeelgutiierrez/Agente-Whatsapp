import type { Metadata } from "next";
import { StoryDemo } from "@/components/story-demo";
import type { Sector } from "@/domain/types";
import "../story.css";

// Versión 1 del captador (antes en /diagnostico): primero un diagnóstico (tres
// preguntas de dolor y una estimación de lo que se pierde al mes) y luego la
// historia con sus números. Se guarda para comparar; oculta y sin indexar.
export const metadata: Metadata = {
  title: "Diagnóstico gratis de tu WhatsApp · ANAX",
  description:
    "Cuéntanos de tu negocio en 30 segundos y te decimos cuánto te cuesta no contestar a tiempo, y cómo solucionarlo.",
  robots: { index: false, follow: false },
};

const SECTORS: Sector[] = ["clinica", "peluqueria", "taller", "otro"];

export default async function DiagnosticoOld({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const raw = params.sector;
  const sector = (Array.isArray(raw) ? raw[0] : raw) as Sector | undefined;
  return (
    <StoryDemo
      initialSector={sector && SECTORS.includes(sector) ? sector : undefined}
    />
  );
}
