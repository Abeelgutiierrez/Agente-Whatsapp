"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Botón flotante "Probar la demo" (solo móvil). Aparece cuando los botones
// del hero y del contacto final no se ven, para no tapar contenido.
export function FloatingDemo() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const targets = [".lp-hero-ctas", "#contacto"]
      .map((q) => document.querySelector(q))
      .filter((el): el is Element => Boolean(el));
    if (!targets.length) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      setVisible(![...seen.values()].some(Boolean));
    });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);
  return (
    <Link
      className={`lp-float${visible ? " is-visible" : ""}`}
      href="/demo"
      data-cta="flotante"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
    >
      Probar la demo <ArrowRight size={16} aria-hidden />
    </Link>
  );
}
