import AsyncStorage from "@react-native-async-storage/async-storage";
import bs58 from "bs58";
import { Buffer } from "buffer";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  USDC_DECIMALS,
  buildAndSignDurableNonceTransfer,
  configuredMint,
  decodePacket,
  devnetRpcUrl,
  encodePacket,
  inspectSignedTransfer,
  readNonceValue,
  submitSignedDevnetTransfer,
} from "@solghost/protocol";

const NONCE_KEY = "solghost.nonce.v1";

export type CachedNonce = {
  nonceAccount: string;
  nonceValue: string;
  updatedAt: string;
};

export function connection(): Connection {
  return new Connection(devnetRpcUrl(), "confirmed");
}

export function formatUsdc(raw: bigint): string {
  const negative = raw < 0n;
  const value = negative ? -raw : raw;
  const whole = value / 1_000_000n;
  const fraction = (value % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole.toString()}${fraction ? `.${fraction}` : ""}`;
}

export function parseUsdc(text: string): bigint {
  const trimmed = text.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) {
    throw new Error("Enter an amount like 1.25. Six decimals at most.");
  }
  const [whole, fraction = ""] = trimmed.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
}

export async function solBalance(owner: PublicKey): Promise<bigint> {
  return BigInt(await connection().getBalance(owner, "confirmed"));
}

export async function usdcBalance(owner: PublicKey): Promise<bigint> {
  const ata = getAssociatedTokenAddressSync(configuredMint(), owner);
  try {
    const balance = await connection().getTokenAccountBalance(ata, "confirmed");
    return BigInt(balance.value.amount);
  } catch {
    return 0n;
  }
}

export async function loadNonce(): Promise<CachedNonce | null> {
  const raw = await AsyncStorage.getItem(NONCE_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as CachedNonce;
}

export async function createNonceAccount(payer: Keypair): Promise<CachedNonce> {
  const rpc = connection();
  const nonceKeypair = Keypair.generate();
  const rent = await rpc.getMinimumBalanceForRentExemption(80);
  const latest = await rpc.getLatestBlockhash("confirmed");
  const transaction = new Transaction({
    feePayer: payer.publicKey,
    recentBlockhash: latest.blockhash,
  }).add(
    SystemProgram.createNonceAccount({
      fromPubkey: payer.publicKey,
      noncePubkey: nonceKeypair.publicKey,
      authorizedPubkey: payer.publicKey,
      lamports: rent,
    }),
  );
  transaction.sign(payer, nonceKeypair);
  const signature = await rpc.sendRawTransaction(transaction.serialize(), { skipPreflight: false });
  const result = await rpc.confirmTransaction(
    { signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight },
    "confirmed",
  );
  if (result.value.err) {
    throw new Error(`Devnet rejected the nonce account: ${JSON.stringify(result.value.err)}`);
  }
  return refreshNonce(nonceKeypair.publicKey.toBase58());
}

export async function refreshNonce(nonceAccount: string): Promise<CachedNonce> {
  const nonceValue = await readNonceValue(devnetRpcUrl(), nonceAccount);
  const cached: CachedNonce = {
    nonceAccount,
    nonceValue,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(NONCE_KEY, JSON.stringify(cached));
  return cached;
}

export async function signOfflineTransfer(input: {
  payer: Keypair;
  destination: string;
  amount: bigint;
}): Promise<{ packet: string; signature: string }> {
  const cached = await loadNonce();
  if (!cached) {
    throw new Error("Create a durable nonce account while you are online first.");
  }
  let destination: PublicKey;
  try {
    destination = new PublicKey(input.destination);
  } catch {
    throw new Error("That recipient is not a Solana address.");
  }
  const built = buildAndSignDurableNonceTransfer({
    payerSecret: input.payer.secretKey,
    nonceAccount: cached.nonceAccount,
    nonceValue: cached.nonceValue,
    destinationOwner: destination.toBase58(),
    amount: input.amount,
  });
  return {
    packet: encodePacket(built.raw),
    signature: bs58.encode(Uint8Array.from(Buffer.from(built.signature, "base64"))),
  };
}

export async function submitPacket(packet: string) {
  const raw = decodePacket(packet);
  return submitSignedDevnetTransfer(raw, devnetRpcUrl());
}

/** What this packet will do, or null when it does not pass the relay checks. */
export function describePacket(packet: string): { amount: string; destination: string; feePayer: string } | null {
  try {
    const inspected = inspectSignedTransfer(decodePacket(packet));
    return {
      amount: formatUsdc(inspected.amount),
      destination: inspected.destination,
      feePayer: inspected.feePayer,
    };
  } catch {
    return null;
  }
}

export const usdcDecimals = USDC_DECIMALS;

/** Circle devnet USDC unless SOLGHOST_MINT or EXPO_PUBLIC_SOLGHOST_MINT is set. */
export function devnetUsdcMint(): string {
  return configuredMint().toBase58();
}
