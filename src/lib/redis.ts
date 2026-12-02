import { Redis } from "@upstash/redis";

/**
 * Upstash REST credentials.
 *
 * Prefer the UPSTASH_REDIS_REST_* pair. The Vercel Marketplace Upstash
 * integration writes the same database as KV_REST_API_URL and
 * KV_REST_API_TOKEN, so that pair is the fallback. A URL from one pair is
 * never mixed with a token from the other.
 */
export function redisRestCredentials(): { url: string; token: string } | null {
  const pairs = [
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
  ] as const;

  for (const [url, token] of pairs) {
    const trimmedUrl = url?.trim();
    const trimmedToken = token?.trim();
    if (trimmedUrl && trimmedToken) return { url: trimmedUrl, token: trimmedToken };
  }

  return null;
}

export function redisClient(): Redis | null {
  const credentials = redisRestCredentials();
  if (!credentials) return null;
  return new Redis(credentials);
}
