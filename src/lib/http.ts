export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

const DEFAULT_MAX_BYTES = 16_384;

export async function readJson(
  request: Request,
  maxBytes = DEFAULT_MAX_BYTES,
): Promise<
  { ok: true; value: unknown } | { ok: false; status: number; message: string }
> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (Number.isFinite(length) && length > maxBytes) {
      return { ok: false, status: 413, message: "That request is too large." };
    }
  }

  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      status: 415,
      message: "Send JSON with content-type application/json.",
    };
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, status: 400, message: "Couldn't read that request." };
  }

  if (text.length > maxBytes) {
    return { ok: false, status: 413, message: "That request is too large." };
  }
  if (!text.trim()) {
    return { ok: false, status: 400, message: "The request body was empty." };
  }

  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, message: "That body isn't valid JSON." };
  }
}
