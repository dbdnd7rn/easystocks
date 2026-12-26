# EasyStocks

A React Native (Expo) demo app for buying slices of US shares from $1.
**All money is virtual and all prices are samples.** Nothing connects to a bank, broker or mobile money yet.

## Run it on your phone

1. Install Node.js 22 or newer on a computer.
2. In this folder run `npm install`, then `npx expo start`.
3. Install **Expo Go** on your phone and scan the QR code. If Expo Go doesn't support this SDK version yet, run `npx expo run:android` or make a development build with `npx eas-cli@latest build`.

`npx expo start --web` opens it in a browser.

## What's inside

Login and sign up, ID check (demo), PIN, 50 companies and funds, buy and sell from $1, add and withdraw, automatic buys, price alerts, goals, insights, statements, receipts, notifications, 10 lessons with quizzes, a word list, a help centre, draft terms, and English or Chichewa.

## Where things are

| File | What it holds |
|---|---|
| `src/config.ts` | App name, exchange rate, fee, smallest order, payment methods, support contact |
| `src/theme.ts` | Colours and fonts |
| `src/market.ts` | Companies, simulated prices, US market hours |
| `src/account.ts` | Buying, selling, automatic buys, alerts, statements, insights |
| `src/info.ts` | Lessons, quizzes, word list, help answers, terms, risks, privacy |
| `src/lang.ts` | Chichewa. **First draft: have a fluent speaker check it** |
| `src/ui.tsx` | Buttons, charts, the black curve, icons, forms |
| `src/screens/` | One file per screen |

## Build the Android app

1. Make a free account on expo.dev and create a project called `easystocks`.
2. In that project's GitHub settings, connect this repository.
3. Put the project ID in `app.json` under `extra.eas.projectId`.
4. Run `npx eas-cli@latest build -p android --profile preview`. It gives you an .apk file to install.

`mw.easystocks.app` in `app.json` is the app's permanent ID. Change it before the first store release if you want another one.

## Going live later

- The terms, risks and privacy pages are drafts. A lawyer in Malawi has to check them.
- The ID check collects nothing. The live app needs a real identity check service.
- The PIN is only lightly scrambled on the device. Keep it in secure storage (`expo-secure-store`) and check it on the server.
- Automatic buys and price alerts only run while the app is open. The live app needs a server for them.
- Login is a stand-in: it accepts anything and checks nothing. Real accounts need a server.
- Swap `priceAt()` and `history()` in `src/market.ts` for the broker's market data.
- Move `buy()`, `sell()`, `add()` and `withdraw()` from `src/account.ts` to your own server, which talks to the broker and the payment provider. **Never put broker API keys in the app**: anyone can pull them out of it.
- Don't accept real money before the Reserve Bank of Malawi has approved it.

## The test server

`server/` holds accounts, sign-in and pretend trading. It runs `src/actions.ts`, the same rules the app uses.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | Postgres address |
| `ADMIN_CODE` | Turns an account into an admin (Profile, Password and phones). Never put it in the code |
| `INVITE_CODE` | People need this to create an account. Never put it in the code |
| `ORIGINS` | Web addresses allowed to call the server, separated by commas |

Build: `cd server && npm ci --include=dev && npm run build`. Start: `node server/dist/index.js`.
Test: start it with `INVITE_CODE=TEST-INVITE ADMIN_CODE=TEST-ADMIN` and a throwaway database, then `node server/test.mjs http://localhost:10000`.

It is for a small test only: no backups, no email, and prices are made up.
