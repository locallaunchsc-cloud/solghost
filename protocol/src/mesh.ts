import { PACKET_PREFIX, MAX_MESH_HOPS } from "./constants";

export type MeshEnvelope = {
  v: 1;
  hops: number;
  packet: string;
};

export type InboxItem = {
  id: string;
  packet: string;
  hops: number;
  status: "pending" | "submitted" | "confirmed" | "failed";
};

export function encodePacket(raw: Uint8Array): string {
  const bytes = Buffer.from(raw);
  return `${PACKET_PREFIX}${bytes.toString("base64")}`;
}

export function decodePacket(text: string): Buffer {
  const trimmed = text.trim();
  const payload = trimmed.startsWith(PACKET_PREFIX) ? trimmed.slice(PACKET_PREFIX.length) : trimmed;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload) || payload.length % 4 !== 0) {
    throw new Error("That packet is not a SolGhost signed transaction.");
  }
  const bytes = Buffer.from(payload, "base64");
  if (bytes.toString("base64") !== payload) {
    throw new Error("That packet is not a SolGhost signed transaction.");
  }
  return bytes;
}

export function wrapEnvelope(packet: string, hops = 0): MeshEnvelope {
  return { v: 1, hops, packet };
}

export function parseEnvelope(text: string): MeshEnvelope {
  const trimmed = text.trim();
  if (trimmed.startsWith(PACKET_PREFIX)) {
    return { v: 1, hops: 0, packet: trimmed };
  }
  const parsed = JSON.parse(trimmed) as Partial<MeshEnvelope>;
  if (parsed.v !== 1 || typeof parsed.packet !== "string" || typeof parsed.hops !== "number") {
    throw new Error("Unrecognised mesh envelope.");
  }
  if (parsed.hops < 0 || parsed.hops > MAX_MESH_HOPS) {
    throw new Error("This packet has been forwarded too many times.");
  }
  return { v: 1, hops: parsed.hops, packet: parsed.packet };
}

/**
 * Store-and-forward. A packet already in the inbox is not added again.
 * Anything past the hop limit is dropped. The returned forward copy has hops + 1.
 */
export function ingestPacket(
  inbox: readonly InboxItem[],
  envelope: MeshEnvelope,
  id: string,
): { inbox: InboxItem[]; forward: MeshEnvelope | null; added: boolean } {
  if (envelope.hops > MAX_MESH_HOPS) {
    return { inbox: [...inbox], forward: null, added: false };
  }
  if (inbox.some((item) => item.id === id)) {
    return { inbox: [...inbox], forward: null, added: false };
  }
  const next: InboxItem = {
    id,
    packet: envelope.packet,
    hops: envelope.hops,
    status: "pending",
  };
  const forward =
    envelope.hops + 1 <= MAX_MESH_HOPS
      ? { v: 1 as const, hops: envelope.hops + 1, packet: envelope.packet }
      : null;
  return { inbox: [...inbox, next], forward, added: true };
}
