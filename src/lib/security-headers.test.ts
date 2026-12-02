import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { securityHeaders } from "./security-headers";

describe("security headers", () => {
  it("blocks framing, MIME sniffing, and unexpected object loads", () => {
    const headers = new Map(securityHeaders.map((header) => [header.key, header.value]));
    assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(headers.get("X-Frame-Options"), "DENY");
    const csp = headers.get("Content-Security-Policy") ?? "";
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'self'/);
    assert.match(csp, /form-action 'self'/);
    assert.doesNotMatch(csp, /script-src[^;]*https:/);
  });
});
