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
    answer: `You don't get it from this website. Install ${APP_NAME} while you still have a connection. During a shutdown, someone who already has it can pass the APK from phone to phone. The download on this page is not live, so there is nothing to sideload from here yet.`,
  },
  {
    id: "keys",
    question: "Will this site, or the relay, ask for my keys?",
    answer:
      "No. When the relay is switched on, a phone that regains internet hands it an already-signed transaction. The server submits that transaction. It does not want a seed phrase or a private key, and requests that include them are rejected. Nothing on this page asks for one either.",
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
