import Link from "next/link";

export function DevnetBanner() {
  return (
    <div className="border-b border-white/10 bg-solana-purple/15 px-5 py-2 text-center text-xs leading-5 text-foreground/90">
      Devnet beta. Devnet USDC has no dollar value.{" "}
      <Link href="/try" className="font-medium text-solana-green underline underline-offset-4">
        Submit a signed transaction
      </Link>
    </div>
  );
}
