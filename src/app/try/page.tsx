import type { Metadata } from "next";
import { APP_NAME } from "@/lib/brand";
import { TryDemo } from "@/components/try-demo";

export const metadata: Metadata = {
  title: `Try devnet — ${APP_NAME}`,
  description:
    "Submit an already-signed SolGhost devnet transaction. Devnet USDC has no dollar value, and this page never asks for a key.",
};

export default function TryPage() {
  return (
    <main id="content" className="flex-1 px-5 py-12 sm:py-16">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <p className="font-mono text-xs font-medium tracking-[0.16em] text-solana-green uppercase">
            Devnet beta
          </p>
          <h1 className="mt-3 font-heading text-4xl font-bold tracking-tight text-balance">
            Submit a signed transfer the internet hasn&apos;t seen yet.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-pretty text-muted-foreground">
            Paste the <span className="font-mono text-foreground">sg1:</span> packet from the Android app, or scan its QR code.
            This page sends that already-signed transaction to Solana devnet. It is Circle devnet USDC, capped at 10, and it has no dollar value.
          </p>
          <ul className="mt-6 space-y-2 text-sm leading-6 text-muted-foreground">
            <li>The first instruction must advance a durable nonce.</li>
            <li>The payment must be transferChecked of Circle&apos;s devnet USDC.</li>
            <li>A private key, seed, or keypair is rejected.</li>
            <li>There is no double-spend lock. Solana settles whichever transaction lands first.</li>
          </ul>
        </div>
        <div className="rounded-3xl border border-white/10 bg-card p-5 sm:p-8">
          <TryDemo />
        </div>
      </div>
    </main>
  );
}
