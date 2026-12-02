import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  decodePacket,
  ingestPacket,
  inspectSignedTransfer,
  parseEnvelope,
  type InboxItem,
} from "@solghost/protocol";

const INBOX_KEY = "solghost.inbox.v1";

export async function loadInbox(): Promise<InboxItem[]> {
  const raw = await AsyncStorage.getItem(INBOX_KEY);
  if (!raw) return [];
  return JSON.parse(raw) as InboxItem[];
}

async function saveInbox(inbox: InboxItem[]): Promise<void> {
  await AsyncStorage.setItem(INBOX_KEY, JSON.stringify(inbox));
}

export async function acceptPacketText(text: string): Promise<{ added: boolean; id: string }> {
  const envelope = parseEnvelope(text.trim());
  const raw = decodePacket(envelope.packet);
  const inspected = inspectSignedTransfer(raw);
  const current = await loadInbox();
  const result = ingestPacket(current, envelope, inspected.signature);
  await saveInbox(result.inbox);
  return { added: result.added, id: inspected.signature };
}

export async function markInbox(
  id: string,
  status: InboxItem["status"],
): Promise<void> {
  const current = await loadInbox();
  await saveInbox(current.map((item) => (item.id === id ? { ...item, status } : item)));
}
