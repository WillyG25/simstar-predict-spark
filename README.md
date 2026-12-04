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

## Market lifecycle

| Stage | What happens |
| --- | --- |
| Open and fund | The host authenticates the request and verifies the fixture, its scheduled start, and any match question. The publisher derives the market address from the issuer, sport, fixture, and optional question. The wallet supplies test collateral in the initialize-and-fund transaction. |
| Trade | Eligible football match-winner pools can open before or during the match. Trading closes 75 minutes after scheduled kickoff, and opening a pool requires enough time for the program’s minimum duration and transaction confirmation. The chain enforces the closing timestamp set at creation. Game Day displays that time and stops offering orders earlier when the match is over or play is suspended. |
| Await settlement | After the on-chain close, the host checks the official match result. An unresolved result remains pending. The configured settlement job retries it. |
| Settle and claim | The issuer resolves the pool from the verified result. For “Will the home team win?”, a draw resolves **No**. Wallets can then check their balances and claim winning shares. |

Question markets and other sports open with a kickoff cutoff. Existing pool addresses and cutoffs stay as originally recorded, including the Spurs–Fulham demo and its receipts.

## Host integration

1. Supply a canonical fixture through `fetchFixture(id)`, including its ID, status, and scheduled start. Supply `fetchResult(id, fixture)` with a verified final score or winner. For supported Yes/No questions, supply `validateQuestion` and `fetchQuestionResult`. The host owns fixture verification and scheduler cadence.
2. Configure a dedicated Devnet issuer. Set `FORECASTR_DEVNET_AUTHORITY` on the server and give the client the same public key. Load the signer from `FORECASTR_DEVNET_SIGNER` or `FORECASTR_DEVNET_SIGNER_FILE` on the server. Keep signer material out of the browser and source control.
3. Use `syncForecastrMarket` to prepare the opening transaction and schedule checks for configured pools. The opening flow accepts a user-funded Devnet wallet. Settlement uses the issuer. An already-resolved market returns its recorded outcome.
4. Use `loadPracticeMarket` to verify the pool’s issuer and collateral. Simulate the selected side with `preparePracticeOrder` and submit with `confirmPracticeOrder` only after the user approves the individual practice order. The market scout compares up to three candidates and submits at most one five-test-credit order per opt-in.
5. Read the pool and transaction receipts on [Solana Devnet Explorer](https://explorer.solana.com/?cluster=devnet). The integration uses Devnet test assets and the deployed [Predict Spark program](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet).

The public checkout contains the integration and its test harness. The live Game Day page supplies the match feed, forecasts, and authenticated publishing flow. Choose Devnet in Game Day to open or trade practice markets with free test credits. Forecastr’s points competition has its own pre-match pick locks.
