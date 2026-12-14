import { z } from "zod";
import { BUSINESS_TYPES } from "@/config/site";
import { line, paragraph } from "@/domain/operations";

export const leadSchema = z.object({
  name: line(80, 2, "Escribe tu nombre."),
  business: line(120, 2, "Escribe el nombre de tu negocio."),
  type: z.enum(BUSINESS_TYPES),
  phone: line(30).refine(
    (v) =>
      v.replace(/\D/g, "").length >= 9 && v.replace(/\D/g, "").length <= 15,
    "Escribe un teléfono de entre 9 y 15 cifras.",
  ),
  message: paragraph(1000).default(""),
  privacy: z.literal(true, { error: "Acepta la política de privacidad." }),
  origin: line(40).default("web"),
  /** Cuándo prefiere que le llamemos (demo interactiva). */
  callback: z.enum(["ahora", "mañana", "tarde"]).optional(),
  page: line(200).default(""),
  /** Honeypot: los humanos lo dejan vacío. */
  website: z.string().max(200).default(""),
});
export type Lead = z.infer<typeof leadSchema>;
