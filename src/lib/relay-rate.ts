import { createHash } from "node:crypto";
import { clientIp } from "@/lib/client-ip";
import { redisClient } from "@/lib/redis";
import {
  memoryAllowGlobal,
  memoryAllowIp,
  memoryClaimSignature,
  memoryReleaseSignature,
} from "@/lib/relay-guard";

const WINDOW_SECONDS = 60 * 60;
const SIGNATURE_TTL_SECONDS = 24 * 60 * 60;
const IP_LIMIT = 8;
const GLOBAL_LIMIT = 40;

function ipKey(request: Request): string {
  return createHash("sha256").update(clientIp(request)).digest("hex").slice(0, 24);
}

function signatureKey(signature: string): string {
  return `solghost:relay:sig:${createHash("sha256").update(signature).digest("hex")}`;
}

async function redisAllow(key: string, limit: number): Promise<boolean> {
  const redis = redisClient();
  if (!redis) return false;
  const attempts = await redis.incr(key);
  if (attempts === 1) await redis.expire(key, WINDOW_SECONDS);
  return attempts <= limit;
}

/** True when this address and the whole relay are both under their hourly caps. */
export async function allowRelaySubmit(request: Request): Promise<boolean> {
  const hash = ipKey(request);
  const redis = redisClient();
  if (!redis) return memoryAllowIp(hash) && memoryAllowGlobal();
  const ipAllowed = await redisAllow(`solghost:relay:rl:${hash}`, IP_LIMIT);
  if (!ipAllowed) return false;
  return redisAllow("solghost:relay:global", GLOBAL_LIMIT);
}

/**
 * True the first time this signed transaction is claimed.
 * A second claim is a replay and must not be sent to devnet again.
 */
export async function claimRelaySignature(signature: string): Promise<boolean> {
  const redis = redisClient();
  if (!redis) return memoryClaimSignature(signature);
  const result = await redis.set(signatureKey(signature), "1", {
    nx: true,
    ex: SIGNATURE_TTL_SECONDS,
  });
  return result === "OK";
}

/** Drop a claim when the cluster was not reached, so a network blip can be retried. */
export async function releaseRelaySignature(signature: string): Promise<void> {
  const redis = redisClient();
  if (!redis) {
    memoryReleaseSignature(signature);
    return;
  }
  await redis.del(signatureKey(signature));
}
