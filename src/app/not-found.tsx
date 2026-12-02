import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="content" className="flex flex-1 items-center">
      <div className="mx-auto max-w-lg px-5 py-24">
        <p className="font-mono text-xs tracking-[0.16em] text-solana-green uppercase">404</p>
        <h1 className="mt-3 font-heading text-4xl font-bold tracking-tight">
          That link doesn&apos;t go anywhere.
        </h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          {APP_NAME} is a single page.
        </p>
        <Button
          nativeButton={false}
          render={<Link href="/" />}
          className="mt-6 h-11 rounded-full px-5"
        >
          Back to the page
        </Button>
      </div>
    </main>
  );
}
