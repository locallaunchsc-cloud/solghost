/**
 * Shape check for a future phone → relay handoff.
 * A valid body is an already-signed transaction plus the nonce account
 * it depends on. This module never signs, stores, or submits anything,
 * and it rejects anything that looks like key material.
 */

const CLUSTERS = new Set(["mainnet-beta", "devnet", "testnet"]);
const ALLOWED_FIELDS = new Set(["signedTransaction", "nonceAccount", "cluster"]);

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

const MIN_TX_BYTES = 80;
const MAX_TX_BYTES = 1232;

export type RelayRejection = { ok: false; message: string };

export type RelayAcceptance = { ok: true };

function isKeyField(name: string): boolean {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("privatekey") ||
    normalized.includes("secretkey") ||
    normalized.includes("privkey") ||
    normalized.includes("signingkey") ||
    normalized.includes("mnemonic") ||
    normalized.includes("seedphrase") ||
    normalized.includes("keypair") ||
    normalized === "seed" ||
    normalized === "secret"
  );
}

function containsKeyMaterial(value: unknown, depth = 0): boolean {
  if (depth > 6 || value == null) return false;
  if (Array.isArray(value)) {
    return value.some((item) => containsKeyMaterial(item, depth + 1));
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      if (isKeyField(key) || containsKeyMaterial(nested, depth + 1)) return true;
    }
  }
  return false;
}

/** Decode base58 and require a 32-byte Solana address. */
export function isNonceAccountAddress(value: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) return false;

  const bytes = [0];
  for (let i = 0; i < value.length; i++) {
    const digit = BASE58.indexOf(value[i]);
    if (digit < 0) return false;
    let carry = digit;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  for (let i = 0; i < value.length - 1 && value[i] === "1"; i++) {
    bytes.push(0);
  }

  return bytes.length === 32;
}

function decodedTransactionLength(value: string): number | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    return null;
  }
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value) return null;
  return bytes.length;
}

function looksLikeKeyArray(value: string): boolean {
  return /^\s*\[[\d,\s]+\]\s*$/.test(value);
}

export function validateRelayBody(body: unknown): RelayAcceptance | RelayRejection {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Send a JSON object." };
  }

  if (containsKeyMaterial(body)) {
    return {
      ok: false,
      message:
        "This endpoint never accepts private keys, seeds, or keypairs. Send only a signed transaction and the nonce account address.",
    };
  }

  const record = body as Record<string, unknown>;
  const unexpected = Object.keys(record).filter((key) => !ALLOWED_FIELDS.has(key));
  if (unexpected.length > 0) {
    return {
      ok: false,
      message: "Unexpected field. Send signedTransaction, nonceAccount, and an optional cluster.",
    };
  }

  const { signedTransaction, nonceAccount, cluster } = record;

  if (typeof signedTransaction !== "string" || !signedTransaction) {
    return {
      ok: false,
      message: "signedTransaction must be a base64-encoded signed transaction.",
    };
  }
  if (looksLikeKeyArray(signedTransaction)) {
    return {
      ok: false,
      message:
        "This endpoint never accepts private keys, seeds, or keypairs. Send the signed transaction as base64.",
    };
  }

  const txBytes = decodedTransactionLength(signedTransaction);
  if (txBytes == null || txBytes < MIN_TX_BYTES || txBytes > MAX_TX_BYTES) {
    return {
      ok: false,
      message: `signedTransaction must be standard base64 decoding to ${MIN_TX_BYTES}–${MAX_TX_BYTES} bytes.`,
    };
  }

  if (typeof nonceAccount !== "string" || !isNonceAccountAddress(nonceAccount)) {
    return {
      ok: false,
      message: "nonceAccount must be the base58 address of the durable nonce account.",
    };
  }

  if (cluster !== undefined && (typeof cluster !== "string" || !CLUSTERS.has(cluster))) {
    return {
      ok: false,
      message: "cluster must be mainnet-beta, devnet, or testnet.",
    };
  }

  return { ok: true };
}

export const RELAY_CONTRACT = {
  live: false,
  method: "POST",
  path: "/api/relay",
  purpose:
    "Future handoff for phones that regain internet. They POST an already-signed transaction. The server will submit that transaction to Solana. It never accepts or stores private keys.",
  body: {
    signedTransaction:
      "Standard base64 of a signed Solana transaction. Decoded length 80–1232 bytes.",
    nonceAccount: "Base58 address of the durable nonce account the signature depends on.",
    cluster: "Optional. One of mainnet-beta, devnet, testnet.",
  },
  notes: [
    "Do not send private keys, seeds, mnemonics, or keypairs. Those requests are rejected.",
    "A body that matches this shape currently returns 501. Nothing is stored or submitted.",
    "Phones should not retry a 501 in a loop. The relay is not live.",
  ],
} as const;
