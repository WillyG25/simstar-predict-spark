# SimStar Game-Day / Predict Spark

This repository contains the Predict Spark integration used by SimStar Game-Day for the Solana Perps and Prediction Markets Hackathon. It includes the Devnet market publisher and settlement logic, the browser-side practice wallet and order client, and the Agent Market Search component. SimStar's sports data, forecasting engine, and application are operated separately.

## Review the integration

[Watch the 2:25 hackathon demo](https://simstar-gameday-demo-video.vercel.app/)

- [Live Game-Day](https://simstar.space/gameday) and [settled Spurs–Fulham practice market](https://simstar.space/gameday/209664?sport=football&practice=settlement)
- [Pool creation and 50-test-credit deposit](https://solscan.io/tx/38YKb8dPzypraNy9DaEzpeFTnY3FiC3PYc8oQPLZVivjC3E7e4CQVzmEuUxGAwZSHfx4xawuoPpuEnj8oUru3nyN?cluster=devnet)
- [Manual five-credit order](https://solscan.io/tx/3L7JgR1zPtpNo9zn7MswnsusAj6pUrD4eA5SuXd3TZdbXgw3CVFcrD8tFywvcuV7PDiN8525LYCTyPLRVJoEePiJ?cluster=devnet)
- [Agent five-credit order](https://solscan.io/tx/4vAiEbnGGezZL7CUbWPbsugyBiWppThpPeCAr37W3edxZJV4B3ZuGypheHb5YecZUPxj29AiUxyJNucAiLMnz2LY?cluster=devnet)
- [Finalized settlement](https://explorer.solana.com/tx/jeHNjFsgbKGS7CT6qrzW79RM9ZyBrCWFjampwgGRsxr7KpBi4T5FyxL11yK1Z8kNGWsb9LVQEtiEJYy8LbCnG4E?cluster=devnet)

## Run the checks

Use Node.js 22 or newer.

```sh
npm ci
npm test
npm run typecheck
npm run inspect
```

The inspector reads the demo market from Solana Devnet and requires no signer. You can pass another market address as an argument. The tests exercise creation and settlement with a test client, fixture identity, and the agent's one-order rule.

## How it works

- `api/forecastr-devnet.cjs` derives the market for a fixture, builds the initialize and fund transaction, and resolves eligible markets from verified results. The host supplies fixture and result adapters. Custom questions also require a host validation function. To run writes in your own environment, use a dedicated Devnet authority and signer.
- `src/lib/forecastrDevnet.ts` creates a browser-local Devnet practice wallet, requests test credits, simulates orders, and submits with a minimum output after confirmation. It also reads positions and builds claims.
- `src/components/ForecastrMarketScout.tsx` compares up to three open pools against probabilities supplied by the host. It can execute at most one five-credit order per explicit opt-in when the fresh quote meets the minimum expected edge.
- `shared/forecastr-devnet.mjs` pins the Devnet program and collateral addresses and defines fixture identity, quote eligibility, and supported settlement rules.
