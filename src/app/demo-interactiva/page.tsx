import type { Metadata } from "next";
import { StoryDemo, type Hook } from "@/components/story-demo";
import type { Sector } from "@/domain/types";
import "../story.css";

// Demo en formato historia para el tráfico de los anuncios (Instagram).
// No está enlazada desde la web y no se indexa: se llega con el enlace o por la
// redirección de src/proxy.ts cuando la visita viene de Instagram.
export const metadata: Metadata = {
  title: "Mira cómo funcionaría en tu negocio · ANAX",
  description:
    "Un asistente de WhatsApp que contesta a tus clientes y te llena la agenda. Míralo en 1 minuto con el nombre de tu negocio.",
  robots: { index: false, follow: false },
};

const HOOKS: Hook[] = ["mensajes", "noche", "tiempo", "ausencias"];
const SECTORS: Sector[] = ["clinica", "peluqueria", "taller", "otro"];

export default async function DemoInteractiva({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const hook = one(params.gancho) as Hook | undefined;
  const sector = one(params.sector) as Sector | undefined;
  return (
    <StoryDemo
      hook={hook && HOOKS.includes(hook) ? hook : "mensajes"}
      initialSector={sector && SECTORS.includes(sector) ? sector : undefined}
    />
  );
}
