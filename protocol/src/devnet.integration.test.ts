import assert from "node:assert/strict";
import { describe, it } from "node:test";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { DEFAULT_DEVNET_RPC } from "./constants";
import { buildAndSignDurableNonceTransfer, inspectSignedTransfer, readNonceValue } from "./transfer";
import { submitSignedDevnetTransfer } from "./submit";

const connection = new Connection(process.env.SOLANA_DEVNET_RPC?.trim() || DEFAULT_DEVNET_RPC, "confirmed");

async function airdrop(pubkey: Keypair["publicKey"], lamports: number) {
  const signature = await connection.requestAirdrop(pubkey, lamports);
  const latest = await connection.getLatestBlockhash("confirmed");
  await connection.confirmTransaction(
    { signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight },
    "confirmed",
  );
}

function fundedPayer(): Keypair | null {
  const secret = process.env.SOLGHOST_DEVNET_SECRET?.trim();
  if (!secret) return null;
  const bytes = secret.startsWith("[")
    ? Uint8Array.from(JSON.parse(secret) as number[])
    : bs58.decode(secret);
  return Keypair.fromSecretKey(bytes);
}

describe("devnet durable nonce", () => {
  it("submits an offline-signed token transfer", { timeout: 180_000 }, async (t) => {
    const payer = fundedPayer();
    if (!payer) {
      t.skip(
        "Public devnet requestAirdrop returns 410. Set SOLGHOST_DEVNET_SECRET to a funded devnet key to run this.",
      );
      return;
    }
    const balance = await connection.getBalance(payer.publicKey);
    if (balance < 500_000_000) {
      try {
        await airdrop(payer.publicKey, 1_000_000_000);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        t.skip(`Could not fund the devnet wallet: ${message}`);
        return;
      }
    }

    const mint = await createMint(connection, payer, payer.publicKey, null, 6);
    const source = await getOrCreateAssociatedTokenAccount(connection, payer, mint, payer.publicKey);
    await mintTo(connection, payer, mint, source.address, payer, 5_000_000n);

    const nonceKeypair = Keypair.generate();
    const rent = await connection.getMinimumBalanceForRentExemption(80);
    const createNonce = new Transaction().add(
      SystemProgram.createNonceAccount({
        fromPubkey: payer.publicKey,
        noncePubkey: nonceKeypair.publicKey,
        authorizedPubkey: payer.publicKey,
        lamports: rent,
      }),
    );
    const createSig = await connection.sendTransaction(createNonce, [payer, nonceKeypair]);
    const latest = await connection.getLatestBlockhash("confirmed");
    await connection.confirmTransaction(
      { signature: createSig, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight },
      "confirmed",
    );

    const nonceValue = await readNonceValue(DEFAULT_DEVNET_RPC, nonceKeypair.publicKey.toBase58());
    const recipient = Keypair.generate();
    const built = buildAndSignDurableNonceTransfer({
      payer,
      nonceAccount: nonceKeypair.publicKey,
      nonceValue,
      destinationOwner: recipient.publicKey,
      amount: 1_000_000n,
      mint,
      maxAmount: 5_000_000n,
    });
    const inspected = inspectSignedTransfer(built.raw, { mint, maxAmount: 5_000_000n });
    assert.equal(inspected.amount, 1_000_000n);

    const submitted = await submitSignedDevnetTransfer(built.raw, connection, {
      mint,
      maxAmount: 5_000_000n,
    });
    assert.equal(submitted.confirmation, "confirmed");
    assert.match(submitted.explorerUrl, /cluster=devnet/);

    const destination = await getOrCreateAssociatedTokenAccount(
      connection,
      payer,
      mint,
      recipient.publicKey,
    );
    assert.equal(BigInt(destination.amount.toString()), 1_000_000n);
  });
});
