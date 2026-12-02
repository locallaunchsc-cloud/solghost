import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Geist, Geist_Mono } from "next/font/google";
import { DevnetBanner } from "@/components/devnet-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_TAGLINE,
  CREDIT_HANDLE,
  CREDIT_URL,
} from "@/lib/brand";
import { getSiteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const syne = localFont({
  variable: "--font-syne",
  display: "swap",
  src: [
    { path: "../../assets/fonts/Syne-Regular.ttf", weight: "500", style: "normal" },
    { path: "../../assets/fonts/Syne-Bold.ttf", weight: "700", style: "normal" },
  ],
});

const siteUrl = getSiteUrl();
const title = `${APP_NAME} — ${APP_TAGLINE}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  authors: [{ name: `@${CREDIT_HANDLE}`, url: CREDIT_URL }],
  creator: `@${CREDIT_HANDLE}`,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: APP_NAME,
    title,
    description: APP_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: APP_DESCRIPTION,
    creator: `@${CREDIT_HANDLE}`,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#07060d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: APP_NAME,
  description: APP_DESCRIPTION,
  url: siteUrl,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${syne.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <SiteHeader />
        <DevnetBanner />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
