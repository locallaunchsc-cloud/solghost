import { APP_NAME } from "@/lib/brand";
import { SectionHeading } from "@/components/section-heading";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const questions = [
  {
    id: "offline",
    question: "Is an offline transfer actually paid?",
    answer:
      "Not yet. Until Solana confirms it, the mesh is carrying a signed instruction the internet cannot see. It is not a balance. The person receiving it cannot tell whether the sender still has the USDC. Treat it as a promise between people who trust each other.",
  },
  {
    id: "double-spend",
    question: "Can the sender double-spend?",
    answer:
      "Yes, until the transfer lands. The sender can spend the same USDC in another transaction that reaches the chain first, or advance the nonce so this signature no longer works. Solana will only settle one of them. If the offline one loses, the receiver is unpaid. Caps stay low so the amount at risk is friend-scale. The number ships with the app, and it is deliberately small.",
  },
  {
    id: "mesh",
    question: "What does a phone on the mesh learn?",
    answer:
      "Who is paying, who is being paid, the USDC amount, and which nonce account the signature depends on. It does not learn a private key, a seed phrase, or anything that can sign a new transfer. Phones can check the signature with no network, and drop a transfer that does not verify. They still cannot know if the USDC is still there.",
  },
  {
    id: "settles",
    question: "What happens when it settles?",
    answer:
      "The first phone with internet submits the signed transaction. The sender pays the SOL fee, because they signed that too. If the nonce is still unused and the USDC is still there, Solana settles it like any other USDC transfer and advances the nonce, so the same signature cannot be replayed. If it fails, no USDC moves. The app can show that once a phone is online.",
  },
  {
    id: "setup",
    question: "What do I need besides USDC?",
    answer:
      "A little SOL for fees, and a durable nonce account. The app creates that account while you still have internet. Set the wallet up before you expect to lose service. A normal Solana transfer expires in about a minute. The nonce is what lets this one wait.",
  },
  {
    id: "install",
    question: "How do I get the app if the internet is already off?",
    answer: `Install the devnet beta APK while you still have a connection. GitHub Actions builds that APK, and this page links it when NEXT_PUBLIC_APK_URL is set. During a shutdown, someone who already has it can pass the file phone to phone. Don't install an APK a stranger sends you and calls ${APP_NAME}.`,
  },
  {
    id: "keys",
    question: "Will this site, or the relay, ask for my keys?",
    answer:
      "No. The devnet relay accepts an already-signed transaction and submits that. It rejects a seed phrase, a private key, or a keypair. Nothing on this page asks for one either. Keys stay in Android secure storage.",
  },
  {
    id: "beta",
    question: "What does the devnet beta actually protect me from?",
    answer:
      "Not a double-spend. Until the transfer lands, the sender can still spend the same devnet USDC online, or advance the nonce so this signature dies. The cap is 10 devnet USDC, and devnet USDC has no dollar value. Durable nonces still work today. Solana's draft SIMD-0723 would remove them after an offline-signature program is ready. No removal date is set. This beta uses them because that is what lets a phone sign now and another phone submit later.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-t border-white/10 bg-[#0c0a14] py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <SectionHeading
          eyebrow="FAQ"
          title="The limits, said plainly."
          lede="Offline is useful because nobody can check the chain. That is also why it is not safe for large amounts or for strangers."
        />
        <Accordion multiple defaultValue={["offline"]} className="border-t border-white/10">
          {questions.map((item) => (
            <AccordionItem key={item.id} value={item.id} className="border-white/10">
              <AccordionTrigger className="py-4 text-base font-medium hover:no-underline">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-6 text-pretty text-muted-foreground">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
