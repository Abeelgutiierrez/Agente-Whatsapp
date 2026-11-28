import type { Metadata } from "next";
import { Instrument_Sans, Unbounded } from "next/font/google";
import "./globals.css";

// Tipografías de la marca común (autoalojadas por next/font).
const display = Unbounded({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-display",
  display: "swap",
});
const text = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-text",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Reservas", template: "%s · Reservas" },
  description:
    "Citas por WhatsApp y la agenda del día en un solo panel. Piloto local con datos ficticios.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
