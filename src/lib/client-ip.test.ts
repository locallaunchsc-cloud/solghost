import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientIp } from "./client-ip";

function request(headers: Record<string, string>) {
  return {
    headers: {
      get(name: string) {
        return headers[name.toLowerCase()] ?? null;
      },
    },
  };
}

describe("clientIp", () => {
  it("prefers the platform x-real-ip over a spoofed forwarded list", () => {
    const ip = clientIp(
      request({
        "x-forwarded-for": "1.1.1.1, 2.2.2.2",
        "x-real-ip": "203.0.113.8",
      }),
    );
    assert.equal(ip, "203.0.113.8");
  });

  it("uses the last forwarded hop when the platform did not set x-real-ip", () => {
    const ip = clientIp(request({ "x-forwarded-for": "198.51.100.4, 203.0.113.9" }));
    assert.equal(ip, "203.0.113.9");
  });

  it("does not treat a missing address as a fresh bucket key from the caller", () => {
    assert.equal(clientIp(request({})), "unknown");
  });
});
