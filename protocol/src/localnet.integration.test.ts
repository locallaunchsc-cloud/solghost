import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { DEVNET_USDC_MINT, MAX_TRANSFER_RAW } from "./constants";
import {
  buildAndSignDurableNonceTransfer,
  configuredMint,
  decodePacket,
  encodePacket,
  inspectSignedTransfer,
  readNonceValue,
  submitSignedDevnetTransfer,
} from "./index";

const RPC_PORT = 18899;
const FAUCET_PORT = 19900;
const RPC_URL = `http://127.0.0.1:${RPC_PORT}`;

let validator: ChildProcess | null = null;
let ledgerDir: string | null = null;
const validatorLog: string[] = [];

function validatorBin(): string {
  const home = process.env.HOME ?? "";
  const candidates = [
    process.env.SOLANA_TEST_VALIDATOR,
    join(home, ".local/share/solana/install/active_release/bin/solana-test-validator"),
    "solana-test-validator",
  ].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    if (candidate.includes("/") && !existsSync(candidate)) continue;
    return candidate;
  }
  return "solana-test-validator";
}

async function waitForRpc(): Promise<Connection> {
  const connection = new Connection(RPC_URL, "confirmed");
  let last = "validator did not answer";
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      await connection.getVersion();
      return connection;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(`${last}\n${validatorLog.slice(-40).join("")}`);
}

async function confirm(connection: Connection, signature: string): Promise<void> {
  const latest = await connection.getLatestBlockhash("confirmed");
  const result = await connection.confirmTransaction(
    { signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight },
    "confirmed",
  );
  if (result.value.err) {
    throw new Error(`Transaction failed: ${JSON.stringify(result.value.err)}`);
  }
}

async function airdrop(connection: Connection, owner: PublicKey, lamports: number): Promise<void> {
  let last: unknown;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const signature = await connection.requestAirdrop(owner, lamports);
      await confirm(connection, signature);
      return;
    } catch (error) {
      last = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw last;
}

function stopValidator(): void {
  if (!validator || validator.exitCode != null) return;
  validator.kill("SIGKILL");
}

function closeConnection(open: Connection | undefined): void {
  const socket = (
    open as unknown as {
      _rpcWebSocket?: { close: () => void; setAutoReconnect?: (enabled: boolean) => void };
    }
  )?._rpcWebSocket;
  socket?.setAutoReconnect?.(false);
  socket?.close();
}

describe("local validator durable nonce transfer", () => {
  let connection: Connection | undefined;

  before(async () => {
    ledgerDir = await mkdtemp(join(tmpdir(), "solghost-ledger-"));
    validator = spawn(
      validatorBin(),
      [
        "--reset",
        "--quiet",
        "--ledger",
        ledgerDir,
        "--bind-address",
        "127.0.0.1",
        "--rpc-port",
        String(RPC_PORT),
        "--faucet-port",
        String(FAUCET_PORT),
        "--gossip-port",
        "18001",
        "--dynamic-port-range",
        "18010-18050",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const capture = (chunk: Buffer) => {
      validatorLog.push(chunk.toString());
      if (validatorLog.length > 200) validatorLog.shift();
    };
    validator.stdout?.on("data", capture);
    validator.stderr?.on("data", capture);
    validator.on("error", (error) => {
      validatorLog.push(error.message);
    });
    connection = await waitForRpc();
  });

  after(async () => {
    closeConnection(connection);
    stopValidator();
    if (ledgerDir) await rm(ledgerDir, { recursive: true, force: true });
    delete process.env.SOLGHOST_MINT;
  });

  it(
    "signs offline, relays the sg1 packet, and rejects a replay and an over-cap amount",
    { timeout: 180_000 },
    async () => {
      const payer = Keypair.generate();
      const recipient = Keypair.generate();
      await airdrop(connection, payer.publicKey, 2_000_000_000);

      const mint = await createMint(connection, payer, payer.publicKey, null, 6);
      process.env.SOLGHOST_MINT = mint.toBase58();
      assert.equal(configuredMint().toBase58(), mint.toBase58());
      assert.notEqual(mint.toBase58(), DEVNET_USDC_MINT.toBase58());

      const source = await getOrCreateAssociatedTokenAccount(connection, payer, mint, payer.publicKey);
      const minted = 8_000_000n;
      await mintTo(connection, payer, mint, source.address, payer, minted);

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
      await confirm(connection, createSig);

      const nonceValue = await readNonceValue(RPC_URL, nonceKeypair.publicKey.toBase58());
      const amount = 2_500_000n;
      const destination = getAssociatedTokenAddressSync(mint, recipient.publicKey);
      assert.equal(await connection.getAccountInfo(destination), null);

      // Same arguments the phone's signOfflineTransfer passes: no explicit mint.
      const built = buildAndSignDurableNonceTransfer({
        payerSecret: payer.secretKey,
        nonceAccount: nonceKeypair.publicKey.toBase58(),
        nonceValue,
        destinationOwner: recipient.publicKey.toBase58(),
        amount,
      });
      assert.equal(built.transaction.instructions.length, 3);
      assert.equal(
        built.transaction.instructions[1].programId.toBase58(),
        ASSOCIATED_TOKEN_PROGRAM_ID.toBase58(),
      );
      assert.equal(built.transaction.instructions[1].data[0], 1);

      const packet = encodePacket(built.raw);
      assert.match(packet, /^sg1:/);
      const raw = decodePacket(packet);
      assert.deepEqual(raw, Buffer.from(built.raw));

      const inspected = inspectSignedTransfer(raw);
      assert.equal(inspected.amount, amount);
      assert.equal(inspected.mint, mint.toBase58());
      assert.equal(inspected.nonceAccount, nonceKeypair.publicKey.toBase58());

      const submitted = await submitSignedDevnetTransfer(raw, connection);
      assert.equal(submitted.confirmation, "confirmed");
      assert.equal(submitted.transfer.amount, amount);

      const received = await getAccount(connection, destination);
      assert.equal(received.amount, amount);
      const sender = await getAccount(connection, source.address);
      assert.equal(sender.amount, minted - amount);
      const advanced = await readNonceValue(RPC_URL, nonceKeypair.publicKey.toBase58());
      assert.notEqual(advanced, nonceValue);

      await assert.rejects(
        () => submitSignedDevnetTransfer(raw, connection),
        /already processed|Blockhash not found|nonce/i,
      );
      assert.equal((await getAccount(connection, destination)).amount, amount);
      assert.equal(await readNonceValue(RPC_URL, nonceKeypair.publicKey.toBase58()), advanced);

      assert.throws(
        () =>
          buildAndSignDurableNonceTransfer({
            payerSecret: payer.secretKey,
            nonceAccount: nonceKeypair.publicKey.toBase58(),
            nonceValue: advanced,
            destinationOwner: recipient.publicKey.toBase58(),
            amount: MAX_TRANSFER_RAW + 1n,
          }),
        /cap/i,
      );

      const overCap = buildAndSignDurableNonceTransfer({
        payerSecret: payer.secretKey,
        nonceAccount: nonceKeypair.publicKey.toBase58(),
        nonceValue: advanced,
        destinationOwner: Keypair.generate().publicKey.toBase58(),
        amount: MAX_TRANSFER_RAW + 1n,
        maxAmount: MAX_TRANSFER_RAW + 1n,
      });
      await assert.rejects(() => submitSignedDevnetTransfer(overCap.raw, connection), /cap/i);
      assert.equal(await readNonceValue(RPC_URL, nonceKeypair.publicKey.toBase58()), advanced);
      assert.equal((await getAccount(connection, destination)).amount, amount);

      // The receiver account now exists. A second offline transfer still carries
      // the idempotent create and must land without minting a second account.
      const more = 1_000_000n;
      const second = buildAndSignDurableNonceTransfer({
        payerSecret: payer.secretKey,
        nonceAccount: nonceKeypair.publicKey.toBase58(),
        nonceValue: advanced,
        destinationOwner: recipient.publicKey.toBase58(),
        amount: more,
      });
      assert.equal(second.transaction.instructions[1].data[0], 1);
      const secondRaw = decodePacket(encodePacket(second.raw));
      const secondSubmit = await submitSignedDevnetTransfer(secondRaw, connection);
      assert.equal(secondSubmit.confirmation, "confirmed");
      assert.equal((await getAccount(connection, destination)).amount, amount + more);
      assert.notEqual(await readNonceValue(RPC_URL, nonceKeypair.publicKey.toBase58()), advanced);
    },
  );
});
