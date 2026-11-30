"use client";
import { useEffect } from "react";
import { trackEvent } from "@/lib/track";

// Escucha los clics en cualquier elemento con data-cta y avisa a trackEvent.
export function CtaTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(
        "[data-cta]",
      );
      if (el?.dataset.cta) trackEvent(el.dataset.cta);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
