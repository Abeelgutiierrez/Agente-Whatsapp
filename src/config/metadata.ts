import type { Metadata } from "next";
import type { SectorCopy } from "./sectors";
import { SITE_URL } from "./site";

export function sectorMetadata(copy: SectorCopy): Metadata {
  const url = `/${copy.slug}`;
  return {
    title: copy.seoTitle,
    description: copy.seoDescription,
    alternates: { canonical: url },
    openGraph: {
      title: copy.seoTitle,
      description: copy.seoDescription,
      url,
      siteName: "ANAX",
      locale: "es_ES",
      type: "website",
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "ANAX" }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.seoTitle,
      description: copy.seoDescription,
      images: ["/og-image.png"],
    },
    ...(SITE_URL.startsWith("http") ? { metadataBase: new URL(SITE_URL) } : {}),
  };
}
