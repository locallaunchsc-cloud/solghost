"use client";

import { useState } from "react";
import { CREDIT_HANDLE, CREDIT_URL } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; message: string }
  | { kind: "error"; message: string; code?: string };

export function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const honeypot = String(new FormData(event.currentTarget).get("hp_field") ?? "");
    setStatus({ kind: "loading" });

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          xHandle,
          hp_field: honeypot,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        code?: string;
      } | null;
      const message = data?.message ?? "Something went wrong. Try again.";
      if (!response.ok || !data?.ok) {
        setStatus({ kind: "error", message, code: data?.code });
        return;
      }
      setStatus({ kind: "success", message });
    } catch {
      setStatus({
        kind: "error",
        message: "Couldn't reach the server. Try again in a moment.",
      });
    }
  }

  if (status.kind === "success") {
    return (
      <div role="status" className="rounded-2xl border border-solana-green/30 bg-solana-green/10 p-5">
        <p className="font-heading text-lg font-bold">You&apos;re in.</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{status.message}</p>
      </div>
    );
  }

  const unconfigured = status.kind === "error" && status.code === "storage_unconfigured";

  return (
    <form onSubmit={onSubmit} className="relative space-y-4" noValidate={false}>
      <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="hp_field">Company website</label>
        <input
          id="hp_field"
          name="hp_field"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@email.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={status.kind === "error" && !unconfigured}
          className="h-11 px-3 text-base md:text-sm"
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor="x-handle">X handle</Label>
          <span className="text-xs text-muted-foreground">Optional</span>
        </div>
        <Input
          id="x-handle"
          name="xHandle"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={16}
          placeholder="@you"
          value={xHandle}
          onChange={(event) => setXHandle(event.target.value)}
          className="h-11 px-3 text-base md:text-sm"
        />
      </div>
      <Button
        type="submit"
        disabled={status.kind === "loading"}
        className="h-12 w-full rounded-full text-base"
      >
        {status.kind === "loading" ? "Joining…" : "Join the waitlist"}
      </Button>
      {status.kind === "error" ? (
        <p
          role="alert"
          className={
            unconfigured
              ? "rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm leading-6 text-muted-foreground"
              : "rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-3 text-sm leading-6 text-foreground"
          }
        >
          {unconfigured ? (
            <>
              The waitlist isn&apos;t connected on this deploy yet. Follow{" "}
              <a
                href={CREDIT_URL}
                className="font-medium text-foreground underline underline-offset-4"
              >
                @{CREDIT_HANDLE}
              </a>{" "}
              for news in the meantime.
            </>
          ) : (
            status.message
          )}
        </p>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">
          One email when the Android build is ready to install. No token. No sale.
        </p>
      )}
      <noscript>
        <p className="text-sm text-muted-foreground">JavaScript is required to join the waitlist.</p>
      </noscript>
    </form>
  );
}
