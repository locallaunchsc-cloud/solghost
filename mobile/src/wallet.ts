import * as SecureStore from "expo-secure-store";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

const SECRET_KEY = "solghost.secret.v1";

export async function loadWallet(): Promise<Keypair | null> {
  const stored = await SecureStore.getItemAsync(SECRET_KEY);
  if (!stored) return null;
  return Keypair.fromSecretKey(bs58.decode(stored));
}

export async function createWallet(): Promise<Keypair> {
  const wallet = Keypair.generate();
  await SecureStore.setItemAsync(SECRET_KEY, bs58.encode(wallet.secretKey));
  return wallet;
}

export async function importWallet(secret: string): Promise<Keypair> {
  const trimmed = secret.trim();
  const bytes = trimmed.startsWith("[")
    ? Uint8Array.from(JSON.parse(trimmed) as number[])
    : bs58.decode(trimmed);
  if (bytes.length !== 64) {
    throw new Error("A Solana secret key is 64 bytes, as base58 or a JSON array.");
  }
  const wallet = Keypair.fromSecretKey(bytes);
  await SecureStore.setItemAsync(SECRET_KEY, bs58.encode(wallet.secretKey));
  return wallet;
}

export async function forgetWallet(): Promise<void> {
  await SecureStore.deleteItemAsync(SECRET_KEY);
}
