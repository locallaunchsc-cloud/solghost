/**
 * Client address for rate limits.
 * x-real-ip is set by the platform to the connecting address.
 * The first X-Forwarded-For value is caller-controlled on many proxies, so
 * when x-real-ip is absent the last forwarded hop is used.
 */
export function clientIp(request: { headers: { get(name: string): string | null } }): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 128);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const last = hops[hops.length - 1];
    if (last) return last.slice(0, 128);
  }

  return "unknown";
}
