import { PublicKey } from "@solana/web3.js";

/** Circle's published Solana devnet USDC mint. Not a project token. */
export const DEVNET_USDC_MINT = new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

export const USDC_DECIMALS = 6;

/** 10 devnet USDC. Friend-scale on purpose. There is no double-spend lock. */
export const MAX_TRANSFER_RAW = 10_000_000n;

export const DEFAULT_DEVNET_RPC = "https://api.devnet.solana.com";

export const PACKET_PREFIX = "sg1:";

export const MAX_MESH_HOPS = 5;

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function devnetRpcUrl(): string {
  return process.env.SOLANA_DEVNET_RPC?.trim() || DEFAULT_DEVNET_RPC;
}
