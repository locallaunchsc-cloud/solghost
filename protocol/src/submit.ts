import { Connection, type PublicKey } from "@solana/web3.js";
import { devnetRpcUrl, explorerTxUrl } from "./constants";
import { inspectSignedTransfer, type InspectedTransfer } from "./transfer";

export type SubmitResult = {
  signature: string;
  explorerUrl: string;
  confirmation: "confirmed" | "submitted";
  transfer: InspectedTransfer;
};

export async function submitSignedDevnetTransfer(
  raw: Uint8Array,
  connectionOrRpc: Connection | string = devnetRpcUrl(),
  options?: { mint?: PublicKey; maxAmount?: bigint },
): Promise<SubmitResult> {
  const connection =
    typeof connectionOrRpc === "string"
      ? new Connection(connectionOrRpc, "confirmed")
      : connectionOrRpc;
  const transfer = inspectSignedTransfer(raw, options);
  let confirmation: SubmitResult["confirmation"] = "submitted";
  try {
    const signature = await connection.sendRawTransaction(Buffer.from(raw), {
      skipPreflight: false,
      preflightCommitment: "confirmed",
      maxRetries: 3,
    });
    const latest = await connection.getLatestBlockhash("confirmed");
    const result = await connection.confirmTransaction(
      { signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight },
      "confirmed",
    );
    if (result.value.err) {
      throw new Error(`Devnet rejected the transaction: ${JSON.stringify(result.value.err)}`);
    }
    confirmation = "confirmed";
    return {
      signature,
      explorerUrl: explorerTxUrl(signature),
      confirmation,
      transfer,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Devnet submit failed.";
    if (/already been processed|AlreadyProcessed/i.test(message)) {
      throw new Error("This signed transfer was already processed.");
    }
    throw new Error(message);
  }
}
