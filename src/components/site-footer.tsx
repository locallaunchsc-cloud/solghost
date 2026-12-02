import Link from "next/link";
import { APP_DESCRIPTION, APP_NAME, CREDIT_HANDLE, CREDIT_URL } from "@/lib/brand";

const links = [
  { href: "/#how", label: "How it works" },
  { href: "/#why", label: "Why Solana" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#download", label: "Android APK" },
  { href: "/#waitlist", label: "Waitlist" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-md">
          <p className="font-heading text-base font-bold">{APP_NAME}</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{APP_DESCRIPTION}</p>
          <p className="mt-4 text-sm text-muted-foreground">
            Built by{" "}
            <a
              href={CREDIT_URL}
              className="font-medium text-foreground underline decoration-solana-purple underline-offset-4"
            >
              @{CREDIT_HANDLE}
            </a>
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
