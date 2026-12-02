import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const LIMIT = 8;
const WINDOW_SECONDS = 60 * 60;
const memory = new Map<string, { count: number; resetAt: number }>();

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown").slice(0, 128);
}

function redisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

/** True when this IP may submit. Redis when configured, otherwise this instance's memory. */
export async function allowRelaySubmit(request: Request): Promise<boolean> {
  const hash = createHash("sha256").update(clientIp(request)).digest("hex").slice(0, 24);
  const redis = redisClient();
  if (redis) {
    const key = `solghost:relay:rl:${hash}`;
    const attempts = await redis.incr(key);
    if (attempts === 1) await redis.expire(key, WINDOW_SECONDS);
    return attempts <= LIMIT;
  }

  const now = Date.now();
  const current = memory.get(hash);
  if (!current || current.resetAt <= now) {
    memory.set(hash, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 });
    return true;
  }
  current.count += 1;
  return current.count <= LIMIT;
}
