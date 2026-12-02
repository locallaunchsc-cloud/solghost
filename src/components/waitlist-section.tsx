import { SectionHeading } from "@/components/section-heading";
import { WaitlistForm } from "@/components/waitlist-form";

export function WaitlistSection() {
  return (
    <section id="waitlist" className="px-5 pb-20 sm:pb-28">
      <div className="mx-auto grid max-w-6xl gap-10 rounded-3xl border border-white/10 bg-card px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-2 lg:items-center">
        <SectionHeading
          eyebrow="Waitlist"
          title="Get a note when you can install it."
          lede="Leave an email, and an X handle if you want one on the note. We'll write when the Android build is actually ready."
        />
        <WaitlistForm />
      </div>
    </section>
  );
}
