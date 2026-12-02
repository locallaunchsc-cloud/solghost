import { DownloadSection } from "@/components/download-section";
import { Faq } from "@/components/faq";
import { Hero } from "@/components/hero";
import { HowItWorks } from "@/components/how-it-works";
import { WaitlistSection } from "@/components/waitlist-section";
import { WhySolana } from "@/components/why-solana";

export default function Home() {
  return (
    <main id="content" className="flex-1">
      <Hero />
      <HowItWorks />
      <WhySolana />
      <Faq />
      <DownloadSection />
      <WaitlistSection />
    </main>
  );
}
