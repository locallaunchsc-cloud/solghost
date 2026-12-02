import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  RELAY_GLOBAL_LIMIT,
  RELAY_IP_LIMIT,
  memoryAllowGlobal,
  memoryAllowIp,
  memoryClaimSignature,
  memoryReleaseSignature,
  resetRelayMemory,
} from "./relay-guard";

describe("relay guard", () => {
  it("stops one address after 8 submits and still counts a shared address once", () => {
    resetRelayMemory();
    for (let i = 0; i < RELAY_IP_LIMIT; i++) assert.equal(memoryAllowIp("203.0.113.8"), true);
    assert.equal(memoryAllowIp("203.0.113.8"), false);
    assert.equal(memoryAllowIp("203.0.113.9"), true);
  });

  it("stops the whole relay after the hourly global cap", () => {
    resetRelayMemory();
    for (let i = 0; i < RELAY_GLOBAL_LIMIT; i++) assert.equal(memoryAllowGlobal(), true);
    assert.equal(memoryAllowGlobal(), false);
  });

  it("claims a signature once so a replay does not reach the cluster again", () => {
    resetRelayMemory();
    assert.equal(memoryClaimSignature("sig-a"), true);
    assert.equal(memoryClaimSignature("sig-a"), false);
    memoryReleaseSignature("sig-a");
    assert.equal(memoryClaimSignature("sig-a"), true);
  });
});
