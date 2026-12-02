# Offline USDC

Landing page for **Offline USDC**, an Android-first wallet for sending USDC on Solana when the internet is down.

Phones sign a transfer offline with a Solana durable nonce and pass it across a Bluetooth LE mesh, store and forward. Whichever phone gets online first submits it. Caps stay low because the receiver cannot see the sender's balance until the transfer settles.

The working name is a single constant, `APP_NAME`, in [`src/lib/brand.ts`](src/lib/brand.ts). Change that string to rename the product across the page, metadata, and social card.

This site does not define a token, a ticker, or a contract address. USDC means Circle's existing dollar stablecoin on Solana.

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

Copy [`.env.example`](.env.example) to `.env.local` if you want the waitlist to save signups locally. The page, the APK placeholder, and the relay stub all run with the variables empty.

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Only for the waitlist | REST URL from an Upstash Redis database |
| `UPSTASH_REDIS_REST_TOKEN` | Only for the waitlist | REST token for that database |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical `https://…` origin for social cards and JSON-LD. On Vercel, unset falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`. |

If either Redis variable is missing, `POST /api/waitlist` responds with **503** and a short explanation. The page stays up. Nothing is written.

## Waitlist storage

Signups go to **Upstash Redis**, the Vercel Marketplace replacement for the old Vercel KV.

Turn it on:

1. Deploy or link this project on Vercel (see below). The integration writes into a linked project.
2. Add Upstash Redis and connect it to the project.
   - Dashboard: project → **Storage** → **Create** → **Upstash Redis** (or [the Marketplace](https://vercel.com/marketplace)).
   - CLI, from the linked project directory: `vercel integration add upstash`
3. Confirm the project has `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. The integration sets both. Do not commit them.
4. Redeploy so the serverless functions see the new variables.
5. Locally, pull them without printing them: `vercel env pull .env.local`

What gets stored:

| Redis key | Type | Contents |
| --- | --- | --- |
| `offline-usdc:waitlist:emails` | set | Normalized email addresses, used to ignore duplicates |
| `offline-usdc:waitlist:entries` | list | JSON objects `{ email, xHandle, createdAt, source }` |
| `offline-usdc:waitlist:rl:<hash>` | string | Signup attempts per hashed IP. Expires after one hour. The IP is not stored on the signup. |

Read the list in the Upstash console's data browser. The key prefix is fixed in [`src/lib/waitlist.ts`](src/lib/waitlist.ts) so renaming `APP_NAME` does not orphan existing signups.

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

`POST /api/relay` is the future path for a phone that regains internet and needs to hand off an already-signed transaction. It checks the JSON shape and returns **501**. It does not store the body, submit it to Solana, or accept keys.

`GET /api/relay` returns the contract as JSON.

```json
{
  "signedTransaction": "<standard base64, decoded length 80–1232 bytes>",
  "nonceAccount": "<base58 address of the durable nonce account>",
  "cluster": "mainnet-beta"
}
```

`cluster` is optional: `mainnet-beta`, `devnet`, or `testnet`.

A body that includes a private key, seed, mnemonic, or keypair — including a field whose name says so, or a transaction string that is a JSON array of numbers — is rejected with **400**. A shape that does not match is also **400**. A shape that matches is **501** with `retry: false`, so a phone should not poll it in a loop. Nothing is submitted.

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
4. Deploy. The page, social card, APK placeholder, and relay stub work with no environment variables.
5. To save waitlist emails, add Upstash Redis as described above and redeploy.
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

- No APK. The button is disabled and labeled coming soon.
- No wallet, no signing, and no Solana RPC calls.
- The relay does not broadcast transactions.
- No new token.
