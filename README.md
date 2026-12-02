# SolGhost

Landing page for **SolGhost**, an Android-first wallet for sending USDC on Solana when the internet is down.

Phones sign a transfer offline with a Solana durable nonce and pass it across a Bluetooth LE mesh, store and forward. The payment can move while the internet can't see it. Whichever phone gets online first submits it. Caps stay low because the receiver cannot see the sender's balance until the transfer settles.

The working name is a single constant, `APP_NAME`, in [`src/lib/brand.ts`](src/lib/brand.ts). Change that string to rename the product across the page, metadata, and social card.

This site does not define a token, a ticker, or a contract address. USDC means Circle's existing dollar stablecoin. The Android beta and the relay use Circle's published devnet mint, `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. Devnet USDC has no dollar value.

## Devnet beta

The Android app lives in [`mobile/`](mobile). It is a devnet beta, not a mainnet wallet.

What it does:

1. Create or import a wallet. The secret is stored with Android's secure storage (`expo-secure-store`). Do not import a mainnet key.
2. While online, create a durable nonce account. Devnet SOL has to come from [faucet.solana.com](https://faucet.solana.com/). The public RPC `requestAirdrop` method returns HTTP 410.
3. While offline, sign a Circle devnet USDC transfer against that nonce. The cap is 10 USDC.
4. Show the signed packet as a QR code (`sg1:…`) and advertise it over Bluetooth LE. A receiving phone stores it and can forward it.
5. Whichever phone is online submits the signed bytes to devnet and opens the explorer.

The same packet can be pasted or scanned on [`/try`](/try). `POST /api/relay` submits it. The relay is devnet-only, rate-limited, and rejects keys.

### Limits, said plainly

- There is no double-spend protection beyond Solana itself. Until the transfer lands, the sender can spend the same USDC online or advance the nonce. Only one of those can succeed. The receiver cannot see the balance while offline.
- The cap is 10 devnet USDC per transfer. That is a product limit, not a chain rule.
- Durable nonces still work. Solana's draft [SIMD-0723](https://github.com/solana-foundation/solana-improvement-documents/pull/723) would remove them after an offline-signature program is ready. No removal date is set. This beta uses them because a normal signature dies in about a minute.
- Bluetooth LE is implemented and untested on hardware. It needs two physical Android phones. QR and paste are the paths that do not need a second radio.
- The public devnet faucet is closed, so the automated devnet submit test skips unless `SOLGHOST_DEVNET_SECRET` is a funded key. Unit tests for building, signing, inspecting, and store-and-forward run without a network.

### Get the APK

The debug-signed APK is [solghost-devnet-beta.apk](https://github.com/locallaunchsc-cloud/solghost/releases/download/v0.1.1-devnet-beta/solghost-devnet-beta.apk) on the `v0.1.1-devnet-beta` release. The site links that URL. Set `NEXT_PUBLIC_APK_URL` to point the button somewhere else. The earlier `v0.1.0-devnet-beta` release stays available.

GitHub Actions workflow [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) builds `app-debug.apk` on a push to `main` that touches the app, renames it `solghost-devnet-beta.apk`, and publishes that release. The same file is uploaded as the artifact `solghost-devnet-beta-apk`.

Local build, from a machine with Node 22, JDK 17 or 21, and the Android SDK:

```bash
npm ci --prefix protocol && npm run build --prefix protocol
npm ci --prefix mobile
cd mobile && npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleDebug
```

The APK is `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Allow installs from unknown sources. This is a debug-signed devnet beta.

Protocol tests:

```bash
npm test --prefix protocol
npm run test:localnet --prefix protocol
```

`test:localnet` needs the Agave CLI (`solana-test-validator`) on `PATH`. It boots a local validator, airdrops SOL, creates a 6-decimal mint, funds the sender, creates a durable nonce, and signs offline with the same functions the phone uses. The signed bytes go through the `sg1:` packet codec, then through the same submit path as the relay. The test checks confirmation, the receiver's balance, a nonce advance, a missing receiver token account, a clean replay rejection, and the 10 USDC cap. `SOLGHOST_MINT` points that run at the test mint. Unset, the mint is Circle's devnet USDC.

## Local development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). To use another port:

```bash
npm run dev -- --hostname 127.0.0.1 --port 3847
```

Other scripts:

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```

Copy [`.env.example`](.env.example) to `.env.local` if you want the waitlist to save signups locally. The page, the APK download, and the relay all run with the variables empty. The download button uses the published release APK until `NEXT_PUBLIC_APK_URL` is set.

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Only for the waitlist | REST URL from an Upstash Redis database. Used when this and `UPSTASH_REDIS_REST_TOKEN` are both set. |
| `UPSTASH_REDIS_REST_TOKEN` | Only for the waitlist | REST token paired with `UPSTASH_REDIS_REST_URL`. |
| `KV_REST_API_URL` | Only for the waitlist | Same REST URL, under the name the Vercel Upstash integration writes. Used when the `UPSTASH_REDIS_REST_*` pair is unset. |
| `KV_REST_API_TOKEN` | Only for the waitlist | REST token paired with `KV_REST_API_URL`. |
| `SOLGHOST_MINT` | No | Mint for offline transfers when a caller does not pass one. Unset means Circle's devnet USDC, `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. The local validator test sets this to its own 6-decimal mint. `EXPO_PUBLIC_SOLGHOST_MINT` is the same override in the app. |
| `NEXT_PUBLIC_APK_URL` | No | Overrides the default devnet beta APK link. |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical `https://…` origin for social cards and JSON-LD. On Vercel, unset falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`. |

If neither Redis pair is complete, `POST /api/waitlist` responds with **503** and a short explanation. The page stays up. Nothing is written. A URL from one pair is never used with a token from the other.

## Waitlist storage

Signups go to **Upstash Redis**, the Vercel Marketplace replacement for the old Vercel KV.

Turn it on:

1. Deploy or link this project on Vercel (see below). The integration writes into a linked project.
2. Add Upstash Redis and connect it to the project.
   - Dashboard: project → **Storage** → **Create** → **Upstash Redis** (or [the Marketplace](https://vercel.com/marketplace)).
   - CLI, from the linked project directory: `vercel integration add upstash`
3. Confirm the project has `KV_REST_API_URL` and `KV_REST_API_TOKEN`. That is the pair the Vercel Upstash integration writes. `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` also work, and that pair wins when both are present. Do not commit them.
4. Redeploy so the serverless functions see the new variables.
5. Locally, pull them without printing them: `vercel env pull .env.local`

What gets stored:

| Redis key | Type | Contents |
| --- | --- | --- |
| `solghost:waitlist:emails` | set | Normalized email addresses, used to ignore duplicates |
| `solghost:waitlist:entries` | list | JSON objects `{ email, xHandle, createdAt, source }` |
| `solghost:waitlist:rl:<hash>` | string | Signup attempts per hashed IP. Expires after one hour. The IP is not stored on the signup. |

Read the list in the Upstash console's data browser. The `solghost:waitlist:` prefix is defined in [`src/lib/waitlist.ts`](src/lib/waitlist.ts).

`POST /api/waitlist` accepts JSON:

```json
{ "email": "you@email.com", "xHandle": "you", "hp_field": "" }
```

- `email` is required.
- `xHandle` is optional. A leading `@` is stripped. 1–15 letters, numbers, or underscores.
- `hp_field` is a honeypot. The form hides it from view and from assistive tech. If it is non-empty, the API returns the same success message and does not store anything.
- An optional `startedAt` (milliseconds) is also treated as spam when the request arrives in under 800ms. The page does not send this field.
- With Redis connected, each IP can submit 8 times an hour. Over the limit returns **429**.

## Relay stub

`POST /api/relay` submits an already-signed **devnet** transaction. It checks the shape, rejects keys, requires a durable-nonce `transferChecked` of Circle devnet USDC at or under 10 USDC, and sends the bytes to devnet. It does not store the body.

`GET /api/relay` returns the contract as JSON.

```json
{
  "signedTransaction": "<standard base64, decoded length 80–1232 bytes>",
  "nonceAccount": "<base58 address of the durable nonce account>",
  "cluster": "mainnet-beta"
}
```

`cluster` is optional and must be `devnet` when present. Mainnet is rejected.

A body that includes a private key, seed, mnemonic, or keypair is rejected with **400**. A shape that does not match is also **400**. A transaction devnet accepts returns the signature and an explorer URL. Each IP can submit 8 times an hour. With either Redis pair configured, that limit is shared across instances. Without it, each server instance keeps its own count.

```bash
curl -s http://127.0.0.1:3000/api/relay
curl -s -X POST http://127.0.0.1:3000/api/relay \
  -H 'content-type: application/json' \
  -d '{"privateKey":"no"}'
```

## Deploy on Vercel

The app is a Next.js App Router project. Vercel detects the framework. No custom build command, output directory, or `vercel.json` is required.

1. Push this repository.
2. Import it at [vercel.com/new](https://vercel.com/new). Framework preset: **Next.js**. Root directory: the repository root.
3. Install command `npm install`. Build command `npm run build`. Node.js 22 or newer.
4. Deploy. The page, social card, APK download, and relay work with no environment variables.
5. To save waitlist emails, add Upstash Redis as described above and redeploy. The integration's `KV_REST_API_URL` and `KV_REST_API_TOKEN` are enough.
6. Optional: set `NEXT_PUBLIC_SITE_URL` to the production origin, including `https://`, and redeploy so Open Graph and Twitter image URLs use that host.

From a machine with the Vercel CLI logged in:

```bash
npx vercel link
npx vercel
```

Production:

```bash
npx vercel --prod
```

## Social cards

`src/app/opengraph-image.tsx` and `src/app/twitter-image.tsx` generate a 1200×630 PNG at build time. Metadata in `src/app/layout.tsx` sets `summary_large_image` and `twitter:creator` to `@hoodtoshi`.

The card uses [Syne](https://fonts.google.com/specimen/Syne) (Bonjour Monde), shipped in `assets/fonts/` under the SIL Open Font License. See `assets/fonts/OFL.txt`.

## What is intentionally not here

- No mainnet. The relay rejects anything except devnet.
- No project token, ticker, or new contract. USDC means Circle's USDC.
- No private keys on the server. The relay only accepts an already-signed transaction.
- No double-spend lock beyond the nonce. See the limits above.

## License

The SolGhost code is [MIT](LICENSE).

Two pieces keep their own notices:

- The Syne font in `assets/fonts/` is SIL Open Font License. See `assets/fonts/OFL.txt`. It is not relicensed as MIT.
- The Expo app scaffold notice remains in `mobile/LICENSE` (MIT, copyright 650 Industries / Expo).
