import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  type Connection,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { DEVNET_USDC_MINT, MAX_TRANSFER_RAW, USDC_DECIMALS, configuredMint } from "./constants";

const ADVANCE_NONCE = 4;
const TRANSFER_CHECKED = 12;
const CREATE_IDEMPOTENT = 1;

export type BuiltTransfer = {
  transaction: Transaction;
  raw: Buffer;
  signature: string;
  nonceAccount: string;
  mint: string;
  amount: bigint;
  source: string;
  destination: string;
  destinationOwner: string;
  feePayer: string;
};

export type InspectedTransfer = {
  signature: string;
  nonceAccount: string;
  mint: string;
  amount: bigint;
  decimals: number;
  source: string;
  destination: string;
  feePayer: string;
};

function u32le(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value, 0);
  return buffer;
}

function readU64LE(data: Buffer, offset: number): bigint {
  let value = 0n;
  for (let i = 0; i < 8; i++) value |= BigInt(data[offset + i]) << (8n * BigInt(i));
  return value;
}

export function assertTransferAmount(amount: bigint, maxAmount = MAX_TRANSFER_RAW): void {
  if (amount <= 0n) throw new Error("Amount must be greater than zero.");
  if (amount > maxAmount) {
    throw new Error("Amount is above the devnet beta cap of 10 USDC.");
  }
}

/**
 * Sign a USDC transfer whose lifetime is a durable nonce.
 * Instruction 0 advances the nonce. The nonce value is the recent blockhash,
 * so the signature stays valid until that nonce is used.
 */
export function buildAndSignDurableNonceTransfer(input: {
  payer?: Keypair;
  payerSecret?: Uint8Array;
  nonceAccount: PublicKey | string;
  nonceValue: string;
  destinationOwner: PublicKey | string;
  amount: bigint;
  mint?: PublicKey;
  decimals?: number;
  maxAmount?: bigint;
  createDestinationAccount?: boolean;
}): BuiltTransfer {
  const payer = input.payer ?? Keypair.fromSecretKey(input.payerSecret!);
  const nonceAccount =
    typeof input.nonceAccount === "string" ? new PublicKey(input.nonceAccount) : input.nonceAccount;
  const destinationOwner =
    typeof input.destinationOwner === "string"
      ? new PublicKey(input.destinationOwner)
      : input.destinationOwner;
  const mint = input.mint ?? configuredMint();
  const decimals = input.decimals ?? USDC_DECIMALS;
  const maxAmount = input.maxAmount ?? MAX_TRANSFER_RAW;
  assertTransferAmount(input.amount, maxAmount);

  const source = getAssociatedTokenAddressSync(mint, payer.publicKey, false, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);
  const destination = getAssociatedTokenAddressSync(
    mint,
    destinationOwner,
    false,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );

  const transaction = new Transaction({
    feePayer: payer.publicKey,
    recentBlockhash: input.nonceValue,
  });
  transaction.add(
    SystemProgram.nonceAdvance({
      noncePubkey: nonceAccount,
      authorizedPubkey: payer.publicKey,
    }),
  );
  if (input.createDestinationAccount !== false) {
    transaction.add(
      createAssociatedTokenAccountIdempotentInstruction(
        payer.publicKey,
        destination,
        destinationOwner,
        mint,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      ),
    );
  }
  transaction.add(
    createTransferCheckedInstruction(
      source,
      mint,
      destination,
      payer.publicKey,
      input.amount,
      decimals,
      [],
      TOKEN_PROGRAM_ID,
    ),
  );
  transaction.sign(payer);
  if (!transaction.verifySignatures()) {
    throw new Error("The transfer signature did not verify.");
  }
  const raw = transaction.serialize();
  const signature = transaction.signature;
  if (!signature) throw new Error("The transfer has no signature.");

  return {
    transaction,
    raw,
    signature: Buffer.from(signature).toString("base64"),
    nonceAccount: nonceAccount.toBase58(),
    mint: mint.toBase58(),
    amount: input.amount,
    source: source.toBase58(),
    destination: destination.toBase58(),
    destinationOwner: destinationOwner.toBase58(),
    feePayer: payer.publicKey.toBase58(),
  };
}

export function inspectSignedTransfer(
  raw: Uint8Array,
  options?: { mint?: PublicKey; maxAmount?: bigint; decimals?: number },
): InspectedTransfer {
  const expectedMint = (options?.mint ?? configuredMint()).toBase58();
  const maxAmount = options?.maxAmount ?? MAX_TRANSFER_RAW;
  const expectedDecimals = options?.decimals ?? USDC_DECIMALS;
  const transaction = Transaction.from(raw);
  if (!transaction.verifySignatures()) {
    throw new Error("The transaction signature does not verify.");
  }
  if (!transaction.feePayer) throw new Error("The transaction has no fee payer.");
  if (transaction.instructions.length < 2 || transaction.instructions.length > 3) {
    throw new Error("Expected a nonce advance and one USDC transfer.");
  }

  const advance = transaction.instructions[0];
  if (!advance.programId.equals(SystemProgram.programId)) {
    throw new Error("The first instruction must advance the durable nonce.");
  }
  if (advance.data.length < 4 || advance.data.readUInt32LE(0) !== ADVANCE_NONCE) {
    throw new Error("The first instruction must advance the durable nonce.");
  }
  const nonceAccount = advance.keys[0]?.pubkey;
  if (!nonceAccount) throw new Error("The nonce advance is missing its nonce account.");

  let transfer = transaction.instructions[transaction.instructions.length - 1];
  if (transaction.instructions.length === 3) {
    const create = transaction.instructions[1];
    if (!create.programId.equals(ASSOCIATED_TOKEN_PROGRAM_ID)) {
      throw new Error("Only a durable-nonce USDC transfer can be relayed.");
    }
    if (create.data.length !== 1 || create.data[0] !== CREATE_IDEMPOTENT) {
      throw new Error("Only a durable-nonce USDC transfer can be relayed.");
    }
  }

  if (!transfer.programId.equals(TOKEN_PROGRAM_ID)) {
    throw new Error("The payment must be a Token program transfer.");
  }
  if (transfer.data.length !== 10 || transfer.data[0] !== TRANSFER_CHECKED) {
    throw new Error("The payment must be a transferChecked of devnet USDC.");
  }
  const amount = readU64LE(transfer.data, 1);
  const decimals = transfer.data[9];
  if (decimals !== expectedDecimals) {
    throw new Error("Devnet USDC uses 6 decimals.");
  }
  assertTransferAmount(amount, maxAmount);

  const source = transfer.keys[0]?.pubkey;
  const mint = transfer.keys[1]?.pubkey;
  const destination = transfer.keys[2]?.pubkey;
  if (!source || !mint || !destination) {
    throw new Error("The transfer is missing accounts.");
  }
  if (mint.toBase58() !== expectedMint) {
    throw new Error(
      expectedMint === DEVNET_USDC_MINT.toBase58()
        ? "The relay only submits Circle devnet USDC."
        : `The relay only submits mint ${expectedMint}.`,
    );
  }

  const signature = transaction.signature;
  if (!signature) throw new Error("The transaction has no signature.");

  return {
    signature: Buffer.from(signature).toString("base64"),
    nonceAccount: nonceAccount.toBase58(),
    mint: mint.toBase58(),
    amount,
    decimals,
    source: source.toBase58(),
    destination: destination.toBase58(),
    feePayer: transaction.feePayer.toBase58(),
  };
}

export async function readNonceValue(rpcUrl: string, nonceAccount: string): Promise<string> {
  const { Connection: SolanaConnection, NonceAccount, PublicKey: SolanaPublicKey } = await import("@solana/web3.js");
  const account = new SolanaPublicKey(nonceAccount);
  const connection = new SolanaConnection(rpcUrl, "confirmed");
  try {
    const info = await connection.getAccountInfo(account, "confirmed");
    if (!info) throw new Error("Nonce account not found. Create it while you are online.");
    return NonceAccount.fromAccountData(info.data).nonce;
  } finally {
    const socket = (
      connection as unknown as {
        _rpcWebSocket?: { close: () => void; setAutoReconnect?: (enabled: boolean) => void };
      }
    )._rpcWebSocket;
    socket?.setAutoReconnect?.(false);
    socket?.close();
  }
}

export function advanceNonceDiscriminator(): Buffer {
  return u32le(ADVANCE_NONCE);
}
