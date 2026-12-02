import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/#how", label: "How it works" },
  { href: "/#why", label: "Why Solana" },
  { href: "/#faq", label: "FAQ" },
  { href: "/try", label: "Try devnet" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07060d]/80 backdrop-blur-md">
      <div className="h-0.5 bg-gradient-to-r from-solana-purple via-[#6d5cff] to-solana-green" />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Mark className="size-7 shrink-0" />
          <span className="truncate font-heading text-sm font-bold tracking-tight">
            {APP_NAME}
          </span>
        </Link>
        <nav aria-label="Page" className="hidden items-center gap-6 text-sm text-muted-foreground sm:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>
        <Button
          nativeButton={false}
          render={<Link href="/#waitlist" />}
          className="h-9 rounded-full px-3.5"
        >
          Join
        </Button>
      </div>
    </header>
  );
}
