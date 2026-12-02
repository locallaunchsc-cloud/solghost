import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { formatUsdc, loadNonce, solBalance, usdcBalance } from "../src/chain";
import { colors } from "../src/theme";
import { loadWallet } from "../src/wallet";

export default function HomeScreen() {
  const [address, setAddress] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [sol, setSol] = useState<string>("—");
  const [usdc, setUsdc] = useState<string>("—");
  const [nonce, setNonce] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const subscription = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected));
    });
    return () => subscription();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const wallet = await loadWallet();
        const cached = await loadNonce();
        if (cancelled) return;
        setAddress(wallet?.publicKey.toBase58() ?? null);
        setNonce(cached?.nonceAccount ?? null);
        if (wallet && online) {
          const [lamports, tokens] = await Promise.all([
            solBalance(wallet.publicKey),
            usdcBalance(wallet.publicKey),
          ]);
          if (cancelled) return;
          setSol((Number(lamports) / 1_000_000_000).toFixed(3));
          setUsdc(formatUsdc(tokens));
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not read the wallet.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [online]);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.banner}>Devnet beta. Devnet USDC has no dollar value.</Text>
      <Text style={styles.lead}>
        Sign a USDC transfer while the internet cannot see it. A nearby phone, or the website, submits it to devnet.
      </Text>
      <View style={styles.card}>
        <Text style={styles.label}>Wallet</Text>
        <Text selectable style={styles.value}>
          {address ?? "No wallet yet"}
        </Text>
        <Text style={styles.meta}>
          {online ? "Online" : "Offline"} · {sol} SOL · {usdc} devnet USDC
        </Text>
        <Text style={styles.meta}>Nonce {nonce ? "ready" : "not created"}</Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Link href="/wallet" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Wallet and nonce</Text>
        </Pressable>
      </Link>
      <Link href="/pay" asChild>
        <Pressable style={styles.secondary}>
          <Text style={styles.secondaryText}>Sign offline</Text>
        </Pressable>
      </Link>
      <Link href="/inbox" asChild>
        <Pressable style={styles.secondary}>
          <Text style={styles.secondaryText}>Inbox, QR, and Bluetooth</Text>
        </Pressable>
      </Link>
      <Text style={styles.note}>
        Cap is 10 devnet USDC. There is no double-spend protection until Solana confirms the transfer. Durable nonces still work, and Solana plans to remove them.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 12 },
  banner: { color: colors.green, fontSize: 13, fontWeight: "700" },
  lead: { color: colors.text, fontSize: 22, fontWeight: "700", lineHeight: 28 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    padding: 16,
  },
  label: { color: colors.muted, fontSize: 12, textTransform: "uppercase" },
  value: { color: colors.text, fontSize: 14 },
  meta: { color: colors.muted, fontSize: 13 },
  button: { backgroundColor: colors.green, borderRadius: 999, paddingVertical: 14 },
  buttonText: { color: "#04140c", fontSize: 16, fontWeight: "700", textAlign: "center" },
  secondary: { borderColor: colors.line, borderRadius: 999, borderWidth: 1, paddingVertical: 14 },
  secondaryText: { color: colors.text, fontSize: 16, fontWeight: "600", textAlign: "center" },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  error: { color: colors.danger, fontSize: 13 },
});
