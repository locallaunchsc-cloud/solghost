import { Bluetooth, PenLine, Smartphone, Wifi } from "lucide-react";
import { SectionHeading } from "@/components/section-heading";

const steps = [
  {
    title: "Set it up online",
    body: "Create the wallet and its durable nonce account while you still have a signal. The keys stay on the phone.",
    icon: Smartphone,
  },
  {
    title: "Sign with no signal",
    body: "Enter an amount and a friend. The phone signs a USDC transfer against the nonce. That signature does not need the internet.",
    icon: PenLine,
  },
  {
    title: "Pass it phone to phone",
    body: "Nearby phones check the signature and carry the signed transfer over Bluetooth LE, store and forward. They do not need to be part of the payment.",
    icon: Bluetooth,
  },
  {
    title: "Someone finds a signal",
    body: "The first phone online submits the signed transfer. It cannot change the amount or the recipient. Solana settles an ordinary USDC payment.",
    icon: Wifi,
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-t border-white/10 bg-[#0c0a14] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="How it works"
          title="Four steps. Only the last one needs a signal."
          lede="A signed USDC transfer can move while the internet can't see it. Solana is where it becomes real."
        />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-white/10 bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-solana-purple/15 text-[#c9a6ff]">
                  <step.icon aria-hidden="true" className="size-5" />
                </span>
                <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold tracking-tight">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-pretty text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-3xl border-l-2 border-solana-green/80 pl-4 text-sm leading-6 text-pretty text-muted-foreground">
          Until Solana confirms the transfer, the receiver cannot tell whether the sender still
          has the USDC. Amounts stay small on purpose. This is a way to pay friends, not a cash
          register.
        </p>
      </div>
    </section>
  );
}
