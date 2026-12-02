import { json, readJson } from "@/lib/http";
import {
  isSpamSubmission,
  normalizeEmail,
  normalizeHandle,
  saveWaitlistEntry,
} from "@/lib/waitlist";

const JOINED =
  "You're on the list. We'll email you when the Android build is ready to install.";

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return json({ ok: false, message: parsed.message }, parsed.status);

  const body =
    parsed.value && typeof parsed.value === "object" && !Array.isArray(parsed.value)
      ? (parsed.value as Record<string, unknown>)
      : null;
  if (!body) return json({ ok: false, message: "Send a JSON object." }, 400);

  if (isSpamSubmission(body.hp_field, body.startedAt)) {
    return json({ ok: true, message: JOINED });
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    return json({ ok: false, message: "Enter a valid email address." }, 400);
  }

  const handle = normalizeHandle(body.xHandle);
  if (!handle.ok) {
    return json(
      {
        ok: false,
        message: "X handles are 1–15 letters, numbers, or underscores.",
      },
      400,
    );
  }

  const saved = await saveWaitlistEntry(request, {
    email,
    xHandle: handle.handle,
  });

  if (!saved.ok && saved.reason === "unconfigured") {
    return json(
      {
        ok: false,
        code: "storage_unconfigured",
        message:
          "The waitlist isn't connected on this deploy yet. Follow @hoodtoshi on X for news in the meantime.",
      },
      503,
    );
  }

  if (!saved.ok && saved.reason === "rate") {
    return json(
      {
        ok: false,
        code: "rate_limited",
        message: "Too many signups from this network. Try again in an hour.",
      },
      429,
    );
  }

  if (!saved.ok) {
    return json(
      {
        ok: false,
        code: "storage_error",
        message: "We couldn't save that just now. Try again in a minute.",
      },
      502,
    );
  }

  if (saved.duplicate) {
    return json({
      ok: true,
      message: "That email is already on the list.",
    });
  }

  return json({ ok: true, message: JOINED }, 201);
}
