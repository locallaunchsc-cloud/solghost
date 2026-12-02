import { PublicKey } from "@solana/web3.js";

/** Circle's published Solana devnet USDC mint. Not a project token. */
export const DEVNET_USDC_MINT = new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

/**
 * Mint used when a caller does not pass one.
 * SOLGHOST_MINT (Node, tests, the relay) or EXPO_PUBLIC_SOLGHOST_MINT (the app)
 * overrides Circle's devnet USDC. A local validator test sets SOLGHOST_MINT to
 * its own 6-decimal mint. Unset means Circle's mint.
 */
export function configuredMint(): PublicKey {
  const raw = process.env.SOLGHOST_MINT?.trim() || process.env.EXPO_PUBLIC_SOLGHOST_MINT?.trim();
  if (!raw) return DEVNET_USDC_MINT;
  return new PublicKey(raw);
}

export const USDC_DECIMALS = 6;

/** 10 devnet USDC. Friend-scale on purpose. There is no double-spend lock. */
export const MAX_TRANSFER_RAW = 10_000_000n;

export const DEFAULT_DEVNET_RPC = "https://api.devnet.solana.com";

export const PACKET_PREFIX = "sg1:";

export const MAX_MESH_HOPS = 5;

const BASE58_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;

export function explorerTxUrl(signature: string): string {
  if (!BASE58_SIGNATURE.test(signature)) {
    throw new Error("The transaction signature is not base58.");
  }
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

/** Allow the devnet explorer link and nothing else. */
export function safeExplorerHref(value: string): string | null {
  try {
    const signature = value.slice("https://explorer.solana.com/tx/".length).split("?")[0] ?? "";
    return value === explorerTxUrl(signature) ? value : null;
  } catch {
    return null;
  }
}

export function devnetRpcUrl(): string {
  return process.env.SOLANA_DEVNET_RPC?.trim() || DEFAULT_DEVNET_RPC;
}
