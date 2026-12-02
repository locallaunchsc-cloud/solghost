import bs58 from "bs58";

/**
 * Parse a pasted wallet secret. Errors never include the pasted text.
 * Accepts a base58 64-byte secret key or a JSON array of 64 numbers.
 */
export function parseWalletSecret(secret: string): Uint8Array {
  const trimmed = secret.trim();
  if (trimmed.length === 0 || trimmed.length > 2_000) {
    throw new Error("A Solana secret key is 64 bytes, as base58 or a JSON array.");
  }
  try {
    const bytes = trimmed.startsWith("[")
      ? Uint8Array.from(JSON.parse(trimmed) as number[])
      : bs58.decode(trimmed);
    if (bytes.length !== 64 || bytes.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
      throw new Error("bad length");
    }
    return bytes;
  } catch {
    throw new Error("A Solana secret key is 64 bytes, as base58 or a JSON array.");
  }
}
