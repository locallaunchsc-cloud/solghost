import { APP_NAME } from "@/lib/brand";
import { SectionHeading } from "@/components/section-heading";

const reasons = [
  {
    title: "Durable nonces",
    body: "A normal Solana signature dies in about a minute. A durable nonce stays valid until it is used, so a phone can sign now and another phone can submit hours later.",
  },
  {
    title: "Cheap to clear the backlog",
    body: "When a signal returns, a pile of transfers can land in seconds. The fee is a fraction of a cent in SOL, and the sender already signed it. The phone that submits does not pay.",
  },
  {
    title: "One dollar people already hold",
    body: "The wallet sends Circle's USDC on Solana, and nothing else. One asset keeps the failure modes understandable. There is no project token.",
  },
];

export function WhySolana() {
  return (
    <section id="why" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="Why Solana and USDC"
          title="Solana can hold a signature. USDC is the only thing we send."
          lede="While the internet is gone, any phone can check the signature. Nobody can check the balance. That split is the whole design."
        />
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {reasons.map((reason) => (
            <article
              key={reason.title}
              className="rounded-2xl border border-white/10 bg-card p-6"
            >
              <h3 className="font-heading text-xl font-bold tracking-tight">{reason.title}</h3>
              <p className="mt-3 text-sm leading-6 text-pretty text-muted-foreground">
                {reason.body}
              </p>
            </article>
          ))}
        </div>
        <aside className="mt-4 rounded-2xl border border-white/10 bg-gradient-to-br from-solana-purple/20 via-transparent to-solana-green/10 p-6 sm:p-8">
          <p className="font-mono text-xs font-medium tracking-[0.16em] text-solana-green uppercase">
            Where the idea comes from
          </p>
          <p className="mt-3 max-w-3xl text-base leading-7 text-pretty text-foreground/90 sm:text-lg">
            Jack Dorsey&apos;s Bitchat showed that phones can carry messages over Bluetooth when
            the internet is shut off. People used it that way in Uganda. {APP_NAME} borrows the
            mesh and puts a signed USDC transfer in it instead of a text.
          </p>
        </aside>
      </div>
    </section>
  );
}
