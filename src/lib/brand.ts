/**
 * Working product name. This is the only place it is defined.
 * Rename the product by changing APP_NAME. Titles, the header,
 * the footer, metadata, and the social card all read it from here.
 */
export const APP_NAME = "SolGhost";

export const APP_TAGLINE = "Send USDC with no internet";

export const APP_DESCRIPTION =
  "Payments that move when the internet can't see them. Phones sign USDC transfers offline and pass them over Bluetooth. The first phone with a signal submits them to Solana.";

export const APP_SHARE_LINE =
  "Payments that move when the internet can't see them.";

export const CREDIT_HANDLE = "hoodtoshi";

export const CREDIT_URL = "https://x.com/hoodtoshi";

/** Poster split of the tagline. Falls back to one line if the wording changes. */
export function splitTagline(tagline: string = APP_TAGLINE): {
  lead: string;
  accent: string | null;
} {
  const marker = " with ";
  const index = tagline.indexOf(marker);
  if (index <= 0) return { lead: tagline, accent: null };
  return {
    lead: tagline.slice(0, index),
    accent: tagline.slice(index + 1),
  };
}
