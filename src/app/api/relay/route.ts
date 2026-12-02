import { decodePacket, explorerTxUrl, inspectSignedTransfer, submitSignedDevnetTransfer } from "@solghost/protocol";
import { json, readJson } from "@/lib/http";
import { RELAY_CONTRACT, validateRelayBody } from "@/lib/relay";
import { allowRelaySubmit, claimRelaySignature, releaseRelaySignature } from "@/lib/relay-rate";

/**
 * Devnet relay. Phones POST an already-signed transaction.
 * Keys are rejected. Only a durable-nonce devnet USDC transfer is submitted.
 */

export async function GET() {
  return Response.json(RELAY_CONTRACT);
}

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return json({ ok: false, message: parsed.message }, parsed.status);

  if (
    parsed.value &&
    typeof parsed.value === "object" &&
    !Array.isArray(parsed.value) &&
    typeof (parsed.value as { signedTransaction?: unknown }).signedTransaction === "string"
  ) {
    const record = parsed.value as { signedTransaction: string };
    const trimmed = record.signedTransaction.trim().replace(/\s+/g, "");
    record.signedTransaction = trimmed.startsWith("sg1:") ? trimmed.slice(4) : trimmed;
  }

  const result = validateRelayBody(parsed.value);
  if (!result.ok) return json({ ok: false, message: result.message }, 400);

  const body = parsed.value as { signedTransaction: string; nonceAccount?: string };
  let raw: Buffer;
  try {
    raw = decodePacket(body.signedTransaction);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read that transaction.";
    return json({ ok: false, message }, 400);
  }

  let inspected;
  try {
    inspected = inspectSignedTransfer(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "That transaction cannot be relayed.";
    return json({ ok: false, message }, 400);
  }
  if (body.nonceAccount && inspected.nonceAccount !== body.nonceAccount) {
    return json(
      { ok: false, message: "nonceAccount does not match the nonce advanced by this transaction." },
      400,
    );
  }

  if (!(await allowRelaySubmit(request))) {
    return json(
      {
        ok: false,
        code: "rate_limited",
        message: "Too many devnet submits from this network. Try again in an hour.",
      },
      429,
    );
  }

  const claimed = await claimRelaySignature(inspected.signature);
  if (!claimed) {
    return json(
      {
        ok: false,
        code: "replay",
        message: "This signed transfer was already processed.",
      },
      409,
    );
  }

  try {
    const submitted = await submitSignedDevnetTransfer(raw);
    return json({
      ok: true,
      cluster: "devnet",
      signature: submitted.signature,
      explorerUrl: submitted.explorerUrl || explorerTxUrl(submitted.signature),
      confirmation: submitted.confirmation,
      amount: submitted.transfer.amount.toString(),
      mint: submitted.transfer.mint,
      nonceAccount: submitted.transfer.nonceAccount,
      message:
        submitted.confirmation === "confirmed"
          ? "Devnet confirmed the transfer."
          : "Devnet accepted the transaction. Confirmation is still pending.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Devnet did not accept that transaction.";
    if (/already processed/i.test(message)) {
      return json({ ok: false, code: "replay", message }, 409);
    }
    await releaseRelaySignature(inspected.signature).catch(() => {});
    console.error("devnet relay submit failed");
    return json({ ok: false, message }, 502);
  }
}
