"use client";

import { useState } from "react";
import { safeExplorerHref } from "@solghost/protocol";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { qrImageTooLarge } from "@/lib/qr-image";

type Result =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | {
      kind: "done";
      message: string;
      signature: string;
      explorerUrl: string;
      confirmation: string;
      amount: string;
    };

export function TryDemo() {
  const [packet, setPacket] = useState("");
  const [result, setResult] = useState<Result>({ kind: "idle" });

  async function submit(text: string) {
    setResult({ kind: "loading" });
    try {
      const response = await fetch("/api/relay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          signedTransaction: text.trim(),
          cluster: "devnet",
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        signature?: string;
        explorerUrl?: string;
        confirmation?: string;
        amount?: string;
      } | null;
      const explorerUrl = data?.explorerUrl ? safeExplorerHref(data.explorerUrl) : null;
      if (!response.ok || !data?.ok || !data.signature || !explorerUrl) {
        setResult({
          kind: "error",
          message: data?.message ?? "Devnet did not accept that transaction.",
        });
        return;
      }
      setResult({
        kind: "done",
        message: data.message ?? "Submitted.",
        signature: data.signature,
        explorerUrl,
        confirmation: data.confirmation ?? "submitted",
        amount: data.amount ?? "",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not read that transaction.";
      setResult({ kind: "error", message });
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (qrImageTooLarge(file.size)) {
      setResult({ kind: "error", message: "That image is too large. Use a photo under 4 MB." });
      return;
    }
    setResult({ kind: "loading" });
    try {
      const bitmap = await createImageBitmap(file);
      const Detector = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: ImageBitmap) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector;
      if (!Detector) {
        setResult({
          kind: "error",
          message: "This browser cannot scan a QR from a file. Paste the sg1: packet instead.",
        });
        return;
      }
      const codes = await new Detector({ formats: ["qr_code"] }).detect(bitmap);
      const value = codes[0]?.rawValue;
      if (!value) {
        setResult({ kind: "error", message: "No QR code was found in that image." });
        return;
      }
      setPacket(value);
      await submit(value);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not scan that image.";
      setResult({ kind: "error", message });
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(packet);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="packet">Signed transaction</Label>
        <textarea
          id="packet"
          required
          value={packet}
          onChange={(event) => setPacket(event.target.value)}
          spellCheck={false}
          placeholder="sg1:… or base64"
          className="min-h-36 w-full rounded-xl border border-input bg-transparent px-3 py-3 font-mono text-xs leading-5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" disabled={result.kind === "loading"} className="h-11 rounded-full px-5">
          {result.kind === "loading" ? "Submitting…" : "Submit to devnet"}
        </Button>
        <label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-white/15 px-5 text-sm font-medium">
          Scan QR image
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void onFile(file);
            }}
          />
        </label>
      </div>
      {result.kind === "error" ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-3 text-sm leading-6">
          {result.message}
        </p>
      ) : null}
      {result.kind === "done" ? (
        <div role="status" className="rounded-xl border border-solana-green/30 bg-solana-green/10 px-3 py-3 text-sm leading-6">
          <p>{result.message}</p>
          <p className="mt-2 font-mono text-xs break-all text-muted-foreground">{result.signature}</p>
          <a href={result.explorerUrl} className="mt-2 inline-block font-medium text-foreground underline underline-offset-4">
            Open in the explorer ({result.confirmation})
          </a>
        </div>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">
          Paste the packet from the phone, or choose a photo of its QR code. The cap is 10 devnet USDC. No keys.
        </p>
      )}
    </form>
  );
}
