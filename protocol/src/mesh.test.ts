import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ingestPacket, parseEnvelope, wrapEnvelope } from "./mesh";

describe("store and forward", () => {
  it("keeps a new packet and offers a forwarded copy with one more hop", () => {
    const envelope = wrapEnvelope("sg1:AAAA", 0);
    const result = ingestPacket([], envelope, "sig");
    assert.equal(result.added, true);
    assert.equal(result.inbox.length, 1);
    assert.equal(result.inbox[0]?.status, "pending");
    assert.equal(result.forward?.hops, 1);
    assert.equal(result.forward?.packet, "sg1:AAAA");
  });

  it("drops a duplicate and a packet that has already hopped too far", () => {
    const first = ingestPacket([], wrapEnvelope("sg1:AAAA", 0), "sig");
    const duplicate = ingestPacket(first.inbox, wrapEnvelope("sg1:AAAA", 1), "sig");
    assert.equal(duplicate.added, false);
    assert.equal(duplicate.forward, null);
    assert.equal(duplicate.inbox.length, 1);

    const tooFar = ingestPacket([], wrapEnvelope("sg1:BBBB", 6), "other");
    assert.equal(tooFar.added, false);
    assert.throws(() => parseEnvelope(JSON.stringify({ v: 1, hops: 9, packet: "sg1:BBBB" })), /forwarded/);
  });

  it("accepts a bare sg1 packet as hop zero", () => {
    const envelope = parseEnvelope("sg1:AAAA");
    assert.deepEqual(envelope, { v: 1, hops: 0, packet: "sg1:AAAA" });
  });
});
