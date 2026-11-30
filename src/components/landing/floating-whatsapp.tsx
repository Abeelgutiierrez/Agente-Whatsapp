"use client";
import { useEffect, useState } from "react";
import { WhatsAppIcon } from "./whatsapp-icon";

// Botón flotante de WhatsApp (solo móvil). Aparece cuando los botones del
// hero ya no se ven, para no tapar contenido ni duplicar CTAs a la vista.
export function FloatingWhatsApp({ href }: { href: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.querySelector(".lp-hero-ctas");
    const final = document.querySelector(".lp-final-ctas");
    if (!hero) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      setVisible(![...seen.values()].some(Boolean));
    });
    io.observe(hero);
    if (final) io.observe(final);
    return () => io.disconnect();
  }, []);
  return (
    <a
      className={`lp-float${visible ? " is-visible" : ""}`}
      href={href}
      data-cta="flotante"
      aria-label="Hablar con nosotros por WhatsApp"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      target="_blank"
      rel="noopener noreferrer"
    >
      <WhatsAppIcon size={28} />
    </a>
  );
}
