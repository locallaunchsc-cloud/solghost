import { json, readJson } from "@/lib/http";
import { RELAY_CONTRACT, validateRelayBody } from "@/lib/relay";

/**
 * Stub for phones that come back online.
 * GET describes the contract. POST checks the shape.
 * A valid handoff returns 501. Nothing is stored, signed, or submitted.
 */

export async function GET() {
  return Response.json(RELAY_CONTRACT);
}

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return json({ ok: false, message: parsed.message }, parsed.status);

  const result = validateRelayBody(parsed.value);
  if (!result.ok) return json({ ok: false, message: result.message }, 400);

  return json(
    {
      ok: false,
      live: false,
      retry: false,
      code: "not_implemented",
      message:
        "The relay is not live yet. When it is, a phone that regains internet will POST an already-signed transaction here and this server will submit it to Solana. This endpoint never accepts private keys, and this request was not stored or submitted.",
    },
    501,
  );
}
