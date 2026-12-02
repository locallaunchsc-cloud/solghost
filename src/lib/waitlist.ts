import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

/**
 * Waitlist storage.
 *
 * Upstash Redis, provisioned from the Vercel Marketplace, supplies
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. When either is
 * missing, signups are refused with a friendly error and nothing is written.
 *
 * Keys (stable across a rename of the display name):
 * - offline-usdc:waitlist:emails   set of normalized emails
 * - offline-usdc:waitlist:entries  list of JSON signup objects
 * - offline-usdc:waitlist:rl:*     hourly counters, hashed IP, not the signup
 */

export const WAITLIST_EMAILS_KEY = "offline-usdc:waitlist:emails";
export const WAITLIST_ENTRIES_KEY = "offline-usdc:waitlist:entries";

const RATE_PREFIX = "offline-usdc:waitlist:rl:";
const RATE_LIMIT = 8;
const RATE_WINDOW_SECONDS = 60 * 60;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const MIN_SUBMIT_MS = 800;

export type WaitlistEntry = {
  email: string;
  xHandle: string | null;
  createdAt: string;
  source: "landing";
};

export type WaitlistResult =
  | { ok: true; duplicate: boolean }
  | { ok: false; reason: "unconfigured" | "rate" | "error" };

export function isWaitlistStorageConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (email.includes("\n") || email.includes("\r") || !EMAIL.test(email)) return null;
  return email;
}

export function normalizeHandle(value: unknown): { ok: true; handle: string | null } | { ok: false } {
  if (value == null || value === "") return { ok: true, handle: null };
  if (typeof value !== "string") return { ok: false };
  const handle = value.trim().replace(/^@+/, "");
  if (!handle) return { ok: true, handle: null };
  if (!HANDLE.test(handle)) return { ok: false };
  return { ok: true, handle };
}

/**
 * The form hides `hp_field`. Humans leave it empty.
 * A client may also send `startedAt` (ms). A gap under 800ms is treated as a bot.
 * The page itself does not send `startedAt`, so people using autofill are not caught by it.
 */
export function isSpamSubmission(hpField: unknown, startedAt: unknown): boolean {
  if (typeof hpField === "string" ? hpField.trim() !== "" : hpField != null && hpField !== "") {
    return true;
  }
  if (typeof startedAt !== "number" || !Number.isFinite(startedAt)) return false;
  const delta = Date.now() - startedAt;
  return delta >= 0 && delta < MIN_SUBMIT_MS;
}

function redisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 128);
}

export async function saveWaitlistEntry(
  request: Request,
  entry: Omit<WaitlistEntry, "createdAt" | "source">,
): Promise<WaitlistResult> {
  const redis = redisClient();
  if (!redis) return { ok: false, reason: "unconfigured" };

  try {
    const ipHash = createHash("sha256").update(clientIp(request)).digest("hex").slice(0, 24);
    const rateKey = `${RATE_PREFIX}${ipHash}`;
    const attempts = await redis.incr(rateKey);
    if (attempts === 1) {
      await redis.expire(rateKey, RATE_WINDOW_SECONDS);
    }
    if (attempts > RATE_LIMIT) return { ok: false, reason: "rate" };

    const added = await redis.sadd(WAITLIST_EMAILS_KEY, entry.email);
    if (added === 0) return { ok: true, duplicate: true };

    const stored: WaitlistEntry = {
      email: entry.email,
      xHandle: entry.xHandle,
      createdAt: new Date().toISOString(),
      source: "landing",
    };

    try {
      await redis.rpush(WAITLIST_ENTRIES_KEY, stored);
    } catch (error) {
      await redis.srem(WAITLIST_EMAILS_KEY, entry.email).catch(() => {});
      throw error;
    }

    return { ok: true, duplicate: false };
  } catch (error) {
    console.error(
      "waitlist storage failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, reason: "error" };
  }
}
