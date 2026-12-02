import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { parseUsdc, signOfflineTransfer } from "../src/chain";
import { acceptPacketText } from "../src/inboxStore";
import { advertisePacket, stopAdvertising } from "../src/ble";
import { colors } from "../src/theme";
import { loadWallet } from "../src/wallet";

export default function PayScreen() {
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("1");
  const [packet, setPacket] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sign() {
    setBusy(true);
    setStatus(null);
    try {
      const wallet = await loadWallet();
      if (!wallet) throw new Error("Create a wallet first.");
      const signed = await signOfflineTransfer({
        payer: wallet,
        destination: destination.trim(),
        amount: parseUsdc(amount),
      });
      setPacket(signed.packet);
      setSignature(signed.signature);
      await acceptPacketText(signed.packet);
      setStatus("Signed on this phone. Nothing has been sent to Solana.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not sign.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.banner}>Offline step. The cap is 10 devnet USDC.</Text>
      <Text style={styles.note}>
        Two signatures against the same nonce cannot both land. Refresh the nonce after one confirms. The sender can still spend the USDC online before this one settles.
      </Text>
      <TextInput
        value={destination}
        onChangeText={setDestination}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Recipient address"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <TextInput
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="Amount in USDC"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Pressable disabled={busy} style={styles.button} onPress={() => void sign()}>
        <Text style={styles.buttonText}>{busy ? "Signing…" : "Sign with the nonce"}</Text>
      </Pressable>
      {packet ? (
        <View style={styles.qr}>
          <QRCode value={packet} size={220} color={colors.text} backgroundColor={colors.card} />
        </View>
      ) : null}
      {signature ? (
        <Text selectable style={styles.meta}>
          Signature {signature}
        </Text>
      ) : null}
      {packet ? (
        <>
          <Text selectable style={styles.packet}>
            {packet}
          </Text>
          <Pressable
            style={styles.secondary}
            onPress={() =>
              advertisePacket(packet)
                .then(() => setStatus("Advertising this packet over Bluetooth LE."))
                .catch((error: unknown) =>
                  setStatus(error instanceof Error ? error.message : "Bluetooth did not start."),
                )
            }
          >
            <Text style={styles.secondaryText}>Pass it over Bluetooth</Text>
          </Pressable>
          <Pressable
            style={styles.secondary}
            onPress={() =>
              stopAdvertising()
                .then(() => setStatus("Stopped advertising."))
                .catch((error: unknown) =>
                  setStatus(error instanceof Error ? error.message : "Could not stop Bluetooth."),
                )
            }
          >
            <Text style={styles.secondaryText}>Stop Bluetooth</Text>
          </Pressable>
        </>
      ) : null}
      {status ? <Text style={styles.status}>{status}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 12 },
  banner: { color: colors.green, fontSize: 13, fontWeight: "700" },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  input: {
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  button: { backgroundColor: colors.green, borderRadius: 999, paddingVertical: 14 },
  buttonText: { color: "#04140c", fontWeight: "700", textAlign: "center" },
  secondary: { borderColor: colors.line, borderRadius: 999, borderWidth: 1, paddingVertical: 14 },
  secondaryText: { color: colors.text, fontWeight: "600", textAlign: "center" },
  qr: { alignItems: "center", backgroundColor: colors.card, borderRadius: 16, padding: 16 },
  packet: { color: colors.muted, fontSize: 11 },
  meta: { color: colors.text, fontSize: 12 },
  status: { color: colors.text, fontSize: 14, lineHeight: 20 },
});
