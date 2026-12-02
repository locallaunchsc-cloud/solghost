import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createTransferInstruction } from "@solana/spl-token";
import { DEVNET_USDC_MINT, MAX_TRANSFER_RAW } from "./constants";
import { buildAndSignDurableNonceTransfer, inspectSignedTransfer } from "./transfer";
import { decodePacket, encodePacket } from "./mesh";

function sample() {
  const payer = Keypair.generate();
  const nonceAccount = Keypair.generate().publicKey;
  const nonceValue = Keypair.generate().publicKey.toBase58();
  const destinationOwner = Keypair.generate().publicKey;
  return { payer, nonceAccount, nonceValue, destinationOwner };
}

describe("durable nonce USDC transfer", () => {
  it("signs a nonce-advance transfer that another party can inspect", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount,
      nonceValue,
      destinationOwner,
      amount: 1_500_000n,
    });

    assert.equal(built.transaction.recentBlockhash, nonceValue);
    assert.equal(built.transaction.instructions[0].programId.toBase58(), SystemProgram.programId.toBase58());
    assert.equal(built.transaction.instructions[0].data.readUInt32LE(0), 4);
    assert.equal(built.raw[0] < 0x80, true);

    const inspected = inspectSignedTransfer(built.raw);
    assert.equal(inspected.nonceAccount, nonceAccount.toBase58());
    assert.equal(inspected.mint, DEVNET_USDC_MINT.toBase58());
    assert.equal(inspected.amount, 1_500_000n);
    assert.equal(inspected.feePayer, payer.publicKey.toBase58());
    assert.equal(inspected.decimals, 6);

    const roundTrip = decodePacket(encodePacket(built.raw));
    assert.deepEqual(roundTrip, Buffer.from(built.raw));
  });

  it("refuses amounts above the friend-scale cap", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    assert.throws(
      () =>
        buildAndSignDurableNonceTransfer({
          payer,
          nonceAccount,
          nonceValue,
          destinationOwner,
          amount: MAX_TRANSFER_RAW + 1n,
        }),
      /cap/i,
    );
  });

  it("refuses a transfer of a different mint", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    const otherMint = Keypair.generate().publicKey;
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount,
      nonceValue,
      destinationOwner,
      amount: 1n,
      mint: otherMint,
      maxAmount: 10n,
    });
    assert.throws(() => inspectSignedTransfer(built.raw), /Circle devnet USDC/);
    const allowed = inspectSignedTransfer(built.raw, { mint: otherMint, maxAmount: 10n });
    assert.equal(allowed.mint, otherMint.toBase58());
  });

  it("refuses a transaction that is not a nonce transfer", () => {
    const payer = Keypair.generate();
    const tx = new Transaction({
      feePayer: payer.publicKey,
      recentBlockhash: Keypair.generate().publicKey.toBase58(),
    });
    tx.add(
      createTransferInstruction(
        Keypair.generate().publicKey,
        Keypair.generate().publicKey,
        payer.publicKey,
        1,
        [],
        TOKEN_PROGRAM_ID,
      ),
    );
    tx.sign(payer);
    assert.throws(() => inspectSignedTransfer(tx.serialize()), /nonce/);
  });

  it("refuses a tampered signature", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount,
      nonceValue,
      destinationOwner,
      amount: 1n,
    });
    const raw = Buffer.from(built.raw);
    raw[2] ^= 0xff;
    assert.throws(() => inspectSignedTransfer(raw), /signature/i);
  });
});
