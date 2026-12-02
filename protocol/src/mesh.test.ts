import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decodePacket, encodePacket, ingestPacket, MAX_INBOX, parseEnvelope, wrapEnvelope } from "./mesh";
import { Keypair } from "@solana/web3.js";
import { buildAndSignDurableNonceTransfer } from "./transfer";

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

  it("rejects a fractional hop count and an oversized packet", () => {
    assert.throws(
      () => parseEnvelope(JSON.stringify({ v: 1, hops: 1.5, packet: "sg1:AAAA" })),
      /Unrecognised/,
    );
    assert.throws(() => decodePacket(`sg1:${"A".repeat(80)}`), /not a Solana transaction|not a SolGhost/);
    const payer = Keypair.generate();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount: Keypair.generate().publicKey,
      nonceValue: Keypair.generate().publicKey.toBase58(),
      destinationOwner: Keypair.generate().publicKey,
      amount: 1n,
    });
    const packet = encodePacket(built.raw);
    assert.deepEqual(decodePacket(packet), Buffer.from(built.raw));
    assert.throws(() => decodePacket(`${packet}${"A".repeat(9000)}`), /not a SolGhost|not a Solana/);
  });

  it("keeps the inbox bounded when packets keep arriving", () => {
    let inbox: ReturnType<typeof ingestPacket>["inbox"] = [];
    for (let i = 0; i < MAX_INBOX + 5; i++) {
      inbox = ingestPacket(inbox, wrapEnvelope(`sg1:packet-${i}`, 0), `sig-${i}`).inbox;
    }
    assert.equal(inbox.length, MAX_INBOX);
    assert.equal(inbox[0]?.id, "sig-5");
    assert.equal(inbox[inbox.length - 1]?.id, `sig-${MAX_INBOX + 4}`);
  });
});
