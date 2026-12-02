import { useCallback, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { createNonceAccount, devnetUsdcMint, formatUsdc, loadNonce, refreshNonce, solBalance, usdcBalance } from "../src/chain";
import { colors } from "../src/theme";
import { createWallet, forgetWallet, importWallet, loadWallet } from "../src/wallet";
export default function WalletScreen() {
  const [address, setAddress] = useState<string | null>(null);
  const [secret, setSecret] = useState("");
  const [sol, setSol] = useState("—");
  const [usdc, setUsdc] = useState("—");
  const [nonceAccount, setNonceAccount] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const wallet = await loadWallet();
    const nonce = await loadNonce();
    setAddress(wallet?.publicKey.toBase58() ?? null);
    setNonceAccount(nonce?.nonceAccount ?? null);
    if (!wallet) return;
    try {
      const [lamports, tokens] = await Promise.all([
        solBalance(wallet.publicKey),
        usdcBalance(wallet.publicKey),
      ]);
      setSol((Number(lamports) / 1_000_000_000).toFixed(4));
      setUsdc(formatUsdc(tokens));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not reach devnet.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatus(null);
    try {
      await action();
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.banner}>Devnet only. Do not import a mainnet key.</Text>
      <Text selectable style={styles.address}>
        {address ?? "No wallet on this phone."}
      </Text>
      <Text style={styles.meta}>{sol} SOL · {usdc} devnet USDC</Text>
      <Text selectable style={styles.meta}>
        Mint {devnetUsdcMint()}
      </Text>
      <Pressable
        disabled={busy}
        style={styles.button}
        onPress={() =>
          run(async () => {
            await createWallet();
            setStatus("New devnet wallet saved in Android secure storage.");
          })
        }
      >
        <Text style={styles.buttonText}>Create wallet</Text>
      </Pressable>
      <TextInput
        value={secret}
        onChangeText={setSecret}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        secureTextEntry
        textContentType="none"
        placeholder="Import base58 secret or JSON array"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Pressable
        disabled={busy}
        style={styles.secondary}
        onPress={() =>
          run(async () => {
            await importWallet(secret);
            setSecret("");
            setStatus("Imported. This key now lives only in secure storage.");
          })
        }
      >
        <Text style={styles.secondaryText}>Import devnet key</Text>
      </Pressable>
      <Pressable
        disabled={busy || !address}
        style={styles.secondary}
        onPress={() => Linking.openURL("https://faucet.solana.com/")}
      >
        <Text style={styles.secondaryText}>Get devnet SOL</Text>
      </Pressable>
      <Pressable
        disabled={busy || !address}
        style={styles.secondary}
        onPress={() => Linking.openURL("https://faucet.circle.com/")}
      >
        <Text style={styles.secondaryText}>Get Circle devnet USDC</Text>
      </Pressable>
      <Text style={styles.meta}>Nonce account</Text>
      <Text selectable style={styles.address}>
        {nonceAccount ?? "Not created"}
      </Text>
      <Pressable
        disabled={busy || !address}
        style={styles.button}
        onPress={() =>
          run(async () => {
            const wallet = await loadWallet();
            if (!wallet) throw new Error("Create a wallet first.");
            const created = await createNonceAccount(wallet);
            setStatus(`Nonce account ${created.nonceAccount} is ready.`);
          })
        }
      >
        <Text style={styles.buttonText}>{busy ? "Working…" : "Create nonce account"}</Text>
      </Pressable>
      <Pressable
        disabled={busy || !nonceAccount}
        style={styles.secondary}
        onPress={() =>
          run(async () => {
            if (!nonceAccount) return;
            const cached = await refreshNonce(nonceAccount);
            setStatus(`Nonce refreshed at ${cached.updatedAt}.`);
          })
        }
      >
        <Text style={styles.secondaryText}>Refresh nonce</Text>
      </Pressable>
      <Pressable
        disabled={busy || !address}
        style={styles.secondary}
        onPress={() =>
          run(async () => {
            await forgetWallet();
            setStatus("The secret was removed from secure storage.");
          })
        }
      >
        <Text style={styles.secondaryText}>Forget this wallet</Text>
      </Pressable>
      {status ? <Text style={styles.status}>{status}</Text> : null}
      <Text style={styles.note}>
        The public devnet faucet no longer airdrops from RPC. Use the Solana and Circle faucet sites, and paste this address there. A durable nonce account needs a little SOL for rent.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 10 },
  banner: { color: colors.green, fontSize: 13, fontWeight: "700" },
  address: { color: colors.text, fontSize: 14 },
  meta: { color: colors.muted, fontSize: 13 },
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
  status: { color: colors.text, fontSize: 14, lineHeight: 20 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
