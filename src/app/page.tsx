import { LandingPage } from "@/components/landing/landing-page";
import { SECTORS } from "@/config/sectors";
import { sectorMetadata } from "@/config/metadata";
import "./landing.css";

export const metadata = sectorMetadata(SECTORS.general);

export default function Home() {
  return <LandingPage copy={SECTORS.general} />;
}
