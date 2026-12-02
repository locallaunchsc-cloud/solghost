import { APP_DESCRIPTION, APP_TAGLINE, splitTagline } from "@/lib/brand";
import { MeshField } from "@/components/mesh-field";
import { Button } from "@/components/ui/button";

const points = [
  "Keys stay on the phone",
  "Bluetooth, store and forward",
  "Small caps, on purpose",
];

export function Hero() {
  const { lead, accent } = splitTagline(APP_TAGLINE);

  return (
    <section id="top" className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-solana-purple/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-16 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-20 lg:pb-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-solana-green" aria-hidden="true" />
            Devnet beta · Android first · USDC only
          </p>
          <h1 className="mt-5 font-heading text-[2.15rem] leading-[0.96] font-bold tracking-tight sm:text-6xl lg:text-[4.35rem]">
            <span className="block">{lead}</span>
            {accent ? <span className="text-gradient mt-1 block">{accent}</span> : null}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-pretty text-muted-foreground sm:text-lg">
            {APP_DESCRIPTION}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button
              nativeButton={false}
              render={<a href="#waitlist" />}
              className="h-12 rounded-full px-6 text-base"
            >
              Join the waitlist
            </Button>
            <Button
              nativeButton={false}
              variant="outline"
              render={<a href="#how" />}
              className="h-12 rounded-full px-6 text-base"
            >
              How it works
            </Button>
          </div>
          <ul className="mt-7 flex flex-wrap gap-2">
            {points.map((point) => (
              <li
                key={point}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-muted-foreground"
              >
                {point}
              </li>
            ))}
          </ul>
        </div>
        <MeshField />
      </div>
    </section>
  );
}
