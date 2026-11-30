import { ContactProvider } from "@/components/contact";
import { CtaTracker } from "@/components/landing/cta-tracker";
import { Workspace } from "@/components/workspace";
export default function Home() {
  return (
    <ContactProvider>
      <CtaTracker />
      <Workspace />
    </ContactProvider>
  );
}
