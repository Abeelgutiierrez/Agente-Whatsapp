import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Sans, Unbounded } from "next/font/google";
import "./globals.css";
import "./panel.css";
import "./anax.css";

// Mismas tipografías que ANAX Firma: Instrument Sans para leer y Unbounded para los titulares.
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans" });
const display = Unbounded({ subsets: ["latin"], variable: "--font-display" });
// El panel del negocio sigue con Geist, como antes del cambio de marca.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "ANAX · Reservas, clientes y horarios",
  description:
    "Software a medida para pequeños negocios: reservas 24/7 por WhatsApp, agenda y clientes en un solo panel.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es"
      className={`${sans.variable} ${display.variable} ${geist.variable} ${mono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
