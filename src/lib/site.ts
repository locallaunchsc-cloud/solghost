/**
 * Absolute origin for canonical and social URLs.
 * Set NEXT_PUBLIC_SITE_URL in production when you have a stable domain.
 * On Vercel, the deployment host is used when that variable is unset.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (explicit) return explicit;

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production.replace(/^https?:\/\//, "")}`;

  const preview = process.env.VERCEL_URL?.trim();
  if (preview) return `https://${preview.replace(/^https?:\/\//, "")}`;

  return "http://127.0.0.1:3000";
}
