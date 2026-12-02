import * as SecureStore from "expo-secure-store";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { parseWalletSecret } from "@solghost/protocol";

const SECRET_KEY = "solghost.secret.v1";

const secureOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

export async function loadWallet(): Promise<Keypair | null> {
  const stored = await SecureStore.getItemAsync(SECRET_KEY, secureOptions);
  if (!stored) return null;
  try {
    return Keypair.fromSecretKey(parseWalletSecret(stored));
  } catch {
    throw new Error("The saved wallet could not be read.");
  }
}

export async function createWallet(): Promise<Keypair> {
  const wallet = Keypair.generate();
  await SecureStore.setItemAsync(SECRET_KEY, bs58.encode(wallet.secretKey), secureOptions);
  return wallet;
}

export async function importWallet(secret: string): Promise<Keypair> {
  const wallet = Keypair.fromSecretKey(parseWalletSecret(secret));
  await SecureStore.setItemAsync(SECRET_KEY, bs58.encode(wallet.secretKey), secureOptions);
  return wallet;
}

export async function forgetWallet(): Promise<void> {
  await SecureStore.deleteItemAsync(SECRET_KEY, secureOptions);
}
