# Farmer marketplace

Farmers see reference prices and what retailers and wholesalers need. Buyers post requirements with a quantity and a needed-by date. A standards-body account publishes reference prices. Crop search matches English, Hindi, local names, and common spellings. Voice search uses the same search.

## Run locally

```bash
corepack pnpm install
docker compose up -d
corepack pnpm db:push
corepack pnpm seed
corepack pnpm dev
```

- Farmer app: http://localhost:3000
- Buyer app: http://localhost:3001
- API: http://localhost:4000
- Phone app: `corepack pnpm --filter @farmer/mobile ios` or `android`

The phone app is one Expo app for iOS and Android. Sign in as a farmer or a buyer and the screens follow the account. The iOS simulator uses `http://localhost:4000`. The Android emulator uses `http://10.0.2.2:4000`. A physical phone uses the computer running Expo, on port 4000. Set `EXPO_PUBLIC_API_URL` when that guess is wrong.

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
corepack pnpm --filter @farmer/mobile ios
corepack pnpm --filter @farmer/mobile android
```

Development OTP is `123456` (also printed in the API log).

| Phone | Role | Portal |
| --- | --- | --- |
| 9000000001 | Farmer | Farmer app |
| 9000000002 | Retailer | Buyer app |
| 9000000003 | Wholesaler | Buyer app |
| 9000000004 | Standards body | Buyer app |

`corepack pnpm test` runs API tests for search normalisation, current-price selection, and role checks.

## Deploy

The running system needs five services on one machine: Postgres, Meilisearch, the API, the farmer web app, and the buyer web app. A free host that runs a single web process cannot hold that.

```bash
bash scripts/deploy.sh up
```

That builds the stack on ports 4010 (API), 3010 (farmer), and 3011 (buyer), seeds the demo data, and runs `scripts/live-check.mjs` against it. `bash scripts/deploy.sh check` repeats the checks. `bash scripts/deploy.sh down` stops it.

GitHub Actions runs the same script for free on every push to main. It does not publish a public address. A public demo needs a free virtual machine with Docker, such as an Oracle Cloud Always Free Ampere machine. On that machine set `PUBLIC_API_URL`, `FARMER_ORIGIN`, and `BUYER_ORIGIN` to the machine address before `scripts/deploy.sh up`, and open ports 4010, 3010, and 3011.

The demo OTP is `123456`. Leave that off a public address: set `NODE_ENV=production` and unset `DEV_OTP` once the live check has passed. The phone app is not in this server deploy. Point it at the API with `EXPO_PUBLIC_API_URL`.
