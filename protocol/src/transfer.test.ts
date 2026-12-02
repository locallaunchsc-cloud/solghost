import assert from "node:assert/strict";
import { describe, it } from "node:test";
import bs58 from "bs58";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { DEVNET_USDC_MINT, MAX_TRANSFER_RAW, explorerTxUrl, safeExplorerHref } from "./constants";
import { buildAndSignDurableNonceTransfer, inspectSignedTransfer } from "./transfer";
import { decodePacket, encodePacket } from "./mesh";
import { parseWalletSecret } from "./wallet-secret";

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

  it("refuses an over-cap transfer even when the signer raised the local cap", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount,
      nonceValue,
      destinationOwner,
      amount: MAX_TRANSFER_RAW + 1n,
      maxAmount: MAX_TRANSFER_RAW + 1n,
    });
    assert.throws(() => inspectSignedTransfer(built.raw), /cap/i);
  });

  it("refuses a transfer that does not spend the fee payer's token account", () => {
    const payer = Keypair.generate();
    const nonceAccount = Keypair.generate().publicKey;
    const nonceValue = Keypair.generate().publicKey.toBase58();
    const recipient = Keypair.generate().publicKey;
    const destination = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, recipient);
    const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: nonceValue });
    tx.add(
      SystemProgram.nonceAdvance({ noncePubkey: nonceAccount, authorizedPubkey: payer.publicKey }),
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, destination, recipient, DEVNET_USDC_MINT),
      createTransferCheckedInstruction(
        Keypair.generate().publicKey,
        DEVNET_USDC_MINT,
        destination,
        payer.publicKey,
        1n,
        6,
      ),
    );
    tx.sign(payer);
    assert.throws(() => inspectSignedTransfer(tx.serialize()), /fee payer's associated token account/);
  });

  it("refuses a create instruction whose recipient is not the account that gets paid", () => {
    const payer = Keypair.generate();
    const nonceAccount = Keypair.generate().publicKey;
    const nonceValue = Keypair.generate().publicKey.toBase58();
    const recipient = Keypair.generate().publicKey;
    const decoy = Keypair.generate().publicKey;
    const source = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, payer.publicKey);
    const destination = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, recipient);
    const decoyAccount = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, decoy);
    const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: nonceValue });
    tx.add(
      SystemProgram.nonceAdvance({ noncePubkey: nonceAccount, authorizedPubkey: payer.publicKey }),
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, decoyAccount, decoy, DEVNET_USDC_MINT),
      createTransferCheckedInstruction(source, DEVNET_USDC_MINT, destination, payer.publicKey, 1n, 6),
    );
    tx.sign(payer);
    assert.throws(() => inspectSignedTransfer(tx.serialize()), /recipient account/);
  });

  it("refuses a nonce advance authorized by someone other than the fee payer", () => {
    const payer = Keypair.generate();
    const authority = Keypair.generate();
    const nonceAccount = Keypair.generate().publicKey;
    const nonceValue = Keypair.generate().publicKey.toBase58();
    const recipient = Keypair.generate().publicKey;
    const source = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, payer.publicKey);
    const destination = getAssociatedTokenAddressSync(DEVNET_USDC_MINT, recipient);
    const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: nonceValue });
    tx.add(
      SystemProgram.nonceAdvance({ noncePubkey: nonceAccount, authorizedPubkey: authority.publicKey }),
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, destination, recipient, DEVNET_USDC_MINT),
      createTransferCheckedInstruction(source, DEVNET_USDC_MINT, destination, payer.publicKey, 1n, 6),
    );
    tx.sign(payer, authority);
    assert.throws(() => inspectSignedTransfer(tx.serialize()), /fee payer/);
  });

  it("only links a base58 signature on the devnet explorer", () => {
    const { payer, nonceAccount, nonceValue, destinationOwner } = sample();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount,
      nonceValue,
      destinationOwner,
      amount: 1n,
    });
    const signature = Buffer.from(built.transaction.signature!).toString("base64");
    assert.equal(safeExplorerHref("javascript:alert(1)"), null);
    assert.equal(
      safeExplorerHref(
        "https://evil.example/tx/1111111111111111111111111111111111111111111111111111111111111111?cluster=devnet",
      ),
      null,
    );
    assert.throws(() => explorerTxUrl(signature), /base58/);
    const wire = bs58.encode(built.transaction.signature!);
    assert.equal(safeExplorerHref(explorerTxUrl(wire)), explorerTxUrl(wire));
    assert.equal(safeExplorerHref(`${explorerTxUrl(wire)}&next=https://evil.example`), null);
  });

  it("does not echo a pasted secret in the parse error", () => {
    const pasted = "not-a-key-SUPERSECRETTOKEN";
    assert.throws(() => parseWalletSecret(pasted), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message.includes(pasted), false);
      assert.match(error.message, /64 bytes/);
      return true;
    });
    const bytes = Keypair.generate().secretKey;
    assert.equal(parseWalletSecret(JSON.stringify(Array.from(bytes))).length, 64);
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
