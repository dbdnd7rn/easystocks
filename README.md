# EasyStocks

A React Native (Expo) demo app for buying slices of US shares from $1.
**All money is virtual and all prices are samples.** Nothing connects to a bank, broker or mobile money yet.

## Run it on your phone

1. Install Node.js 22 or newer on a computer.
2. In this folder run `npm install`, then `npx expo start`.
3. Install **Expo Go** on your phone and scan the QR code. If Expo Go doesn't support this SDK version yet, run `npx expo run:android` or make a development build with `npx eas-cli@latest build`.

`npx expo start --web` opens it in a browser.

## Where things are

| File | What it holds |
|---|---|
| `src/config.ts` | App name, tagline, exchange rate, fee, smallest order, payment methods |
| `src/theme.ts` | Colours and fonts |
| `src/market.ts` | Companies and the simulated prices |
| `src/account.ts` | Buying, selling, adding, withdrawing, gain or loss |
| `src/info.ts` | Lessons and the fees and safety page |
| `src/ui.tsx` | Buttons, charts, the black curve, icons |
| `src/screens/` | One file per screen |

## Going live later

- Login is a stand-in: it accepts anything and checks nothing. Real accounts need a server.
- Swap `priceAt()` and `history()` in `src/market.ts` for the broker's market data.
- Move `buy()`, `sell()`, `add()` and `withdraw()` from `src/account.ts` to your own server, which talks to the broker and the payment provider. **Never put broker API keys in the app**: anyone can pull them out of it.
- Don't accept real money before the Reserve Bank of Malawi has approved it.
