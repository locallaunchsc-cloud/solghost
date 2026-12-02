import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";
import * as Linking from "expo-linking";
import { describePacket, submitPacket } from "../src/chain";
import { acceptPacketText, loadInbox, markInbox } from "../src/inboxStore";
import { listenForPackets, scanPackets } from "../src/ble";
import { colors } from "../src/theme";
import type { InboxItem } from "@solghost/protocol";

export default function InboxScreen() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [pasted, setPasted] = useState("");
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const reload = useCallback(async () => {
    setItems(await loadInbox());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
      const stop = listenForPackets((packet) => {
        void acceptPacketText(packet)
          .then(() => reload())
          .catch((error: unknown) =>
            setStatus(error instanceof Error ? error.message : "A Bluetooth packet was rejected."),
          );
      });
      return stop;
    }, [reload]),
  );

  async function take(text: string) {
    try {
      const result = await acceptPacketText(text);
      setStatus(result.added ? "Stored. Submit it when this phone is online." : "That signature is already in the inbox.");
      setPasted("");
      setScanning(false);
      await reload();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not read that packet.");
    }
  }

  async function submit(item: InboxItem) {
    setStatus("Submitting to devnet…");
    try {
      const result = await submitPacket(item.packet);
      await markInbox(item.id, result.confirmation === "confirmed" ? "confirmed" : "submitted");
      setStatus(result.confirmation === "confirmed" ? "Devnet confirmed it." : "Devnet accepted it.");
      await Linking.openURL(result.explorerUrl);
      await reload();
    } catch (error) {
      await markInbox(item.id, "failed");
      setStatus(error instanceof Error ? error.message : "Devnet rejected it.");
      await reload();
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.banner}>Store and forward. Devnet beta.</Text>
      <TextInput
        value={pasted}
        onChangeText={setPasted}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Paste an sg1: packet"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Pressable style={styles.button} onPress={() => void take(pasted)}>
        <Text style={styles.buttonText}>Keep this packet</Text>
      </Pressable>
      <Pressable
        style={styles.secondary}
        onPress={() => {
          if (!permission?.granted) {
            void requestPermission();
            return;
          }
          setScanning((value) => !value);
        }}
      >
        <Text style={styles.secondaryText}>{scanning ? "Close camera" : "Scan a QR code"}</Text>
      </Pressable>
      {scanning && permission?.granted ? (
        <CameraView
          style={styles.camera}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={(event) => {
            if (event.data) void take(event.data);
          }}
        />
      ) : null}
      <Pressable
        style={styles.secondary}
        onPress={() =>
          scanPackets()
            .then(async (packets) => {
              for (const packet of packets) await take(packet);
              if (packets.length === 0) setStatus("No SolGhost phone answered the scan.");
            })
            .catch((error: unknown) =>
              setStatus(error instanceof Error ? error.message : "Bluetooth scan failed."),
            )
        }
      >
        <Text style={styles.secondaryText}>Scan Bluetooth for 8 seconds</Text>
      </Pressable>
      {items.map((item) => {
        const details = describePacket(item.packet);
        return (
          <View key={item.id} style={styles.card}>
            <Text style={styles.meta}>{item.status} · hop {item.hops}</Text>
            {details ? (
              <Text selectable style={styles.id}>
                {details.amount} USDC to {details.destination}
              </Text>
            ) : (
              <Text style={styles.id}>This packet does not pass the transfer checks.</Text>
            )}
            <Text selectable style={styles.id}>
              From {details?.feePayer ?? "unknown"}
            </Text>
            {details ? (
              <Pressable style={styles.button} onPress={() => void submit(item)}>
                <Text style={styles.buttonText}>Submit to devnet</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {items.length === 0 ? <Text style={styles.note}>No signed transfers stored on this phone.</Text> : null}
      {status ? <Text style={styles.status}>{status}</Text> : null}
      <Text style={styles.note}>
        Bluetooth needs two physical Android phones and has not been exercised on hardware. QR and paste use the same packet.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 12 },
  banner: { color: colors.green, fontSize: 13, fontWeight: "700" },
  input: {
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    minHeight: 80,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  button: { backgroundColor: colors.green, borderRadius: 999, paddingVertical: 14 },
  buttonText: { color: "#04140c", fontWeight: "700", textAlign: "center" },
  secondary: { borderColor: colors.line, borderRadius: 999, borderWidth: 1, paddingVertical: 14 },
  secondaryText: { color: colors.text, fontWeight: "600", textAlign: "center" },
  camera: { borderRadius: 16, height: 240, overflow: "hidden" },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    padding: 14,
  },
  meta: { color: colors.muted, fontSize: 12, textTransform: "uppercase" },
  id: { color: colors.text, fontSize: 12 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  status: { color: colors.text, fontSize: 14, lineHeight: 20 },
});
