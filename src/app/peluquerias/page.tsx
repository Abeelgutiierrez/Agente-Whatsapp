import { LandingPage } from "@/components/landing/landing-page";
import { SECTORS } from "@/config/sectors";
import { sectorMetadata } from "@/config/metadata";
import "../landing.css";

export const metadata = sectorMetadata(SECTORS.peluquerias);

export default function Page() {
  return <LandingPage copy={SECTORS.peluquerias} />;
}
