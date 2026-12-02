const IP_LIMIT = 8;
const GLOBAL_LIMIT = 40;
const WINDOW_MS = 60 * 60 * 1000;
const SIGNATURE_TTL_MS = 24 * 60 * 60 * 1000;
const MEMORY_MAX = 4_096;

type Bucket = { count: number; resetAt: number };

const ipBuckets = new Map<string, Bucket>();
const seen = new Map<string, number>();
let globalBucket: Bucket = { count: 0, resetAt: 0 };

function prune(now: number): void {
  for (const [key, bucket] of ipBuckets) {
    if (bucket.resetAt <= now) ipBuckets.delete(key);
  }
  for (const [key, expires] of seen) {
    if (expires <= now) seen.delete(key);
  }
  if (ipBuckets.size > MEMORY_MAX) {
    const oldest = ipBuckets.keys().next().value;
    if (oldest) ipBuckets.delete(oldest);
  }
  if (seen.size > MEMORY_MAX) {
    const oldest = seen.keys().next().value;
    if (oldest) seen.delete(oldest);
  }
}

export function resetRelayMemory(): void {
  ipBuckets.clear();
  seen.clear();
  globalBucket = { count: 0, resetAt: 0 };
}

export function memoryAllowIp(ip: string, now = Date.now()): boolean {
  prune(now);
  const current = ipBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  current.count += 1;
  return current.count <= IP_LIMIT;
}

export function memoryAllowGlobal(now = Date.now()): boolean {
  if (globalBucket.resetAt <= now) {
    globalBucket = { count: 1, resetAt: now + WINDOW_MS };
    return true;
  }
  globalBucket.count += 1;
  return globalBucket.count <= GLOBAL_LIMIT;
}

/** True the first time this signature is claimed inside the replay window. */
export function memoryClaimSignature(signature: string, now = Date.now()): boolean {
  prune(now);
  const expires = seen.get(signature);
  if (expires != null && expires > now) return false;
  seen.set(signature, now + SIGNATURE_TTL_MS);
  return true;
}

export function memoryReleaseSignature(signature: string): void {
  seen.delete(signature);
}

export const RELAY_IP_LIMIT = IP_LIMIT;
export const RELAY_GLOBAL_LIMIT = GLOBAL_LIMIT;
