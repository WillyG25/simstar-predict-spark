# SimStar Game-Day / Predict Spark

This repository contains the Solana Devnet **Predict Spark pm-AMM** integration built for **SimStar Game-Day** during the Solana Perps and Prediction Markets Hackathon (1–8 Dec 2026), submitted to the **main track** and the **Best use of the pm-AMM by PREDICT (Spark) bounty**. It includes the Devnet market publisher and verified-score settlement logic, the browser-side practice wallet and order client, the bounded Agent Market Search component, and a no-signer Devnet inspector and test suite.

[![Watch the 2:25 SimStar Game-Day live demo](docs/gameday-devnet-preview.jpg)](https://simstar-gameday-demo-video.vercel.app/)
*Click the image to watch the 2:25 Desktop + Mobile demo: live pool funding, manual and agent orders, Solscan Devnet receipts, and full-time settlement.*

> **Naming note:** Source files in this repo use the `forecastr` prefix (`forecastr-devnet.cjs`, `forecastrDevnet.ts`, `ForecastrMarketScout.tsx`). **Forecastr** is the internal name for SimStar's forecasting module; users see it as **SimStar Game-Day**.

## Problem and solution

**Problem.** Sports forecasts are easy to publish and hard to trust. A model can claim an edge, but fans cannot test it against a live price, most fixtures outside headline matches have no market makers, and there is no public record that a prediction was made before the result.

**Solution.** SimStar Game-Day compares Forecastr's match probabilities with live market prices and opens a Predict Spark pm-AMM pool for any verified fixture, so quotes are always available. Pools settle from a verified final score, and every step (pool creation, manual and agent orders, settlement) leaves a Devnet receipt you can verify with `npm run inspect`. The bounded agent scans at most three pools and places at most one 5-credit order per explicit opt-in, only when the fresh quote still clears the minimum edge.

## Quick links and on-chain receipts

| Item | Link |
| --- | --- |
| 2:25 hackathon demo | [simstar-gameday-demo-video.vercel.app](https://simstar-gameday-demo-video.vercel.app/) |
| Live Game-Day app | [simstar.space/gameday](https://simstar.space/gameday) |
| Settled Spurs–Fulham market (1–1 FT, resolved No) | [simstar.space/gameday/209664](https://simstar.space/gameday/209664?sport=football&practice=settlement) |
| Devnet market account | [`FZPNEptKF49WCiJXHV32tDHi9VgGtFpTdLgbL52T3i3H`](https://explorer.solana.com/address/FZPNEptKF49WCiJXHV32tDHi9VgGtFpTdLgbL52T3i3H?cluster=devnet) |
| Pool creation & 50-credit deposit | [Solscan tx](https://solscan.io/tx/38YKb8dPzypraNy9DaEzpeFTnY3FiC3PYc8oQPLZVivjC3E7e4CQVzmEuUxGAwZSHfx4xawuoPpuEnj8oUru3nyN?cluster=devnet) |
| Manual 5-credit order | [Solscan tx](https://solscan.io/tx/3L7JgR1zPtpNo9zn7MswnsusAj6pUrD4eA5SuXd3TZdbXgw3CVFcrD8tFywvcuV7PDiN8525LYCTyPLRVJoEePiJ?cluster=devnet) |
| Agent 5-credit order | [Solscan tx](https://solscan.io/tx/4vAiEbnGGezZL7CUbWPbsugyBiWppThpPeCAr37W3edxZJV4B3ZuGypheHb5YecZUPxj29AiUxyJNucAiLMnz2LY?cluster=devnet) |
| Finalized settlement (`winning_side=No`) | [Solana Explorer tx](https://explorer.solana.com/tx/jeHNjFsgbKGS7CT6qrzW79RM9ZyBrCWFjampwgGRsxr7KpBi4T5FyxL11yK1Z8kNGWsb9LVQEtiEJYy8LbCnG4E?cluster=devnet) |

### Multi-sport Devnet runs (8 Dec 2026)

Thirteen additional Devnet pools (50 test credits each) and fifteen finalized orders (thirteen manual, two agent, 5 test credits each) across nine sports, bringing the verified total with Spurs–Fulham, five automatic settlements, and one winning-share claim to **14 Devnet pools and 38 finalized transactions across 9 sports**. All trades use Devnet test credits and any market address below can be copied directly into `npm run inspect <market-address>`:

| Sport | Fixture | Market account | Transactions |
| --- | --- | --- | --- |
| Football | Wrexham vs Charlton Athletic | [`HGNMFf4WUo1nBSyvWCiGKrZPC2ZWXZxMWGKe25SKWF6v`](https://solscan.io/account/HGNMFf4WUo1nBSyvWCiGKrZPC2ZWXZxMWGKe25SKWF6v?cluster=devnet) | [Create](https://solscan.io/tx/2JrYXkUnNFNX6ygRTodnVtJkfKL3MD1xUJmM874qYbxpskHuGKMqKFjXuSs4VGGs1RUKdPqk5nSBrcY4gFAq8nqN?cluster=devnet), [Manual](https://solscan.io/tx/4rQufTNvxycfGYLB2T2otDuW9bRKpwnY5S3h8jxULDKWBotVtSHpZSX9kZ7iD1Qf1ZSzmhbYWcFs7VKJiduz2P6J?cluster=devnet), [Agent](https://solscan.io/tx/4tCMzkZ7fsAKnSsJtP46MDrA53TAMpHYjxFQNZQkF2Tbnw5p1xxuNz9TyLwuvve2AGCRfRVX4pcbKX2iGnJs41PG?cluster=devnet) |
| Football | West Bromwich Albion vs Cardiff City | [`kZwD6sahDUWR56Q7Lcn13ibMN8rBQZ45HVrzZuCfHQH`](https://solscan.io/account/kZwD6sahDUWR56Q7Lcn13ibMN8rBQZ45HVrzZuCfHQH?cluster=devnet) | [Create](https://solscan.io/tx/4iDEhdBNzAJTH8oiEFeeh7HpG8oCpJ1GDpPUcJu8tVZ8iDrD47T9DceKAuwU8hkhgYFJji4emCoPHgUqTtawJLTC?cluster=devnet), [Manual](https://solscan.io/tx/65gfA2VWoJKByhVbZCfVepjftzMWY5b1AeNoVpWXGn2jBSzPYTB8yKKvv6kscNLyima9G1zengnsbePbAGg7gG4k?cluster=devnet) |
| Basketball | Barça Basket vs Força Lleida CE | [`EummMSxzDC46N2jDUaQ2GBwVhuxetbdbpK31MPXWaSxs`](https://solscan.io/account/EummMSxzDC46N2jDUaQ2GBwVhuxetbdbpK31MPXWaSxs?cluster=devnet) | [Create](https://solscan.io/tx/4idUjHhCeaR7GwmHyZ2f6WDA6yqZZgU2sKthCZ8q9ksBSt1DzFeCPDpMrHgoH9U1P5P2Yx8HLR1QZkSqaVhqr2Wh?cluster=devnet), [Manual](https://solscan.io/tx/4YGPkcASbRiDX6ksQLW2EDzTPu3JBttKbGpGEfs2Acpym7LLz48iw5yxi4FdE2XW4PeT1YYRvWVGU6pJtG3VcL8L?cluster=devnet), [Agent](https://solscan.io/tx/4XaGWZzvvAs16nhHeN4n8ANeC4jioJWwdvjtET1jVSUKE4hBhxmhszc3dHeV6Nxy9341FuLmWShqdi32RhQNVmkH?cluster=devnet) |
| Basketball | Kosner Baskonia vs Monbus Obradoiro | [`2jmHs5hCWZ4AGRR3uhfXUpb5fgno3p5mtBaqXurhf2te`](https://solscan.io/account/2jmHs5hCWZ4AGRR3uhfXUpb5fgno3p5mtBaqXurhf2te?cluster=devnet) | [Create](https://solscan.io/tx/4E7GLA3M9qxYsoidEKDCDfPju6UMQ9N9BUswr94reRYTFr5kHaENsWsdYtdpqyvqFnWjqMqm5QjHLfjBwuwvVFtP?cluster=devnet), [Manual](https://solscan.io/tx/5bZR9BQrAhdqsSvxw9YD8xR3jZZjh8fr7QxnQSw7iXoY5AjVkQLVCPZSxYQnzNQnGaK87FvnMPYQpooZ4y7CPSPe?cluster=devnet) |
| Tennis | Simon Knezevic vs Thanh Minh Truong | [`GK89DRNEcqFv7ae6GS2am9dGgVN9d4GKW99yfRiro5sA`](https://solscan.io/account/GK89DRNEcqFv7ae6GS2am9dGgVN9d4GKW99yfRiro5sA?cluster=devnet) | [Create](https://solscan.io/tx/5LoYvMnra4Vkmo4cTbxo9xLmw9AZptsYADEgJ5hTyPmQpWFohShT9ZyxzPQHa7KyppRFx1RSFF7VwyfqqmK5hvkN?cluster=devnet), [Manual](https://solscan.io/tx/2DGvsx7GXwWxWin3z1RvNdRgGYwFgivJcJRp4qdfd1mE8YAsnvGucB8RhaaizHXPrYsEmTovE3Y455uyn1NtY7sq?cluster=devnet) |
| Tennis | Yash Chaurasia vs Anup Bangargi | [`5GAHmQJAPGR2KMKmpkDKgU3kTZyFM1s55kRHTQabaUD3`](https://solscan.io/account/5GAHmQJAPGR2KMKmpkDKgU3kTZyFM1s55kRHTQabaUD3?cluster=devnet) | [Create](https://solscan.io/tx/5d39r2yZqpGcPp5k1E18HEPn5zP6WkTnUEBMgQJ5LKaXcee6Zf5qmVVzJDph7THGehTeDJr7gt6HdqgzoomSNwWD?cluster=devnet), [Manual](https://solscan.io/tx/4XibehBbGCBj4Cy2Y61DkDHJYyLg7z22myWWGbiLB7erp4A4bzkN9rfBxV1v4eko7b2bgpwXY9b5BXtAwmygppxi?cluster=devnet) |
| EAFC | Bonanno vs Jonny | [`7ziuWE9X76RHvosCrpB4XZv1wCbvqn29jpDuFfA7xAgn`](https://solscan.io/account/7ziuWE9X76RHvosCrpB4XZv1wCbvqn29jpDuFfA7xAgn?cluster=devnet) | [Create](https://solscan.io/tx/VDhzPSG6dpDRfEDiaR4gRYeJ7t4fqPfH8ZTDxQ4xFYhWy1UXBdmTDL7xRFHNgLWFzWW8TDeQaWuCdxHAANH9Ucr?cluster=devnet), [Manual](https://solscan.io/tx/5HabZfCJbrwh6t7tMBQFvHZWeHhJqUHd1NvBkBpuxxGkJsGDKmPKjASqsTKEe9SVXvwMcMBaKxXsbtyeo4bn6Q1x?cluster=devnet) |
| EAFC | Paulo Neto vs Bonanno | [`FfHJGvGEqJ3qezXa9WQRsT7yCABwbYthepAovT6PUEvo`](https://solscan.io/account/FfHJGvGEqJ3qezXa9WQRsT7yCABwbYthepAovT6PUEvo?cluster=devnet) | [Create](https://solscan.io/tx/566vhvEYHt52BH1ay1j3sssiVSDuyGJ7W7ayBNReYQ62ggsB4HMuRi5FZ2cYFGy55M4XMxrhPqcXh35sKK5KZV9p?cluster=devnet), [Manual](https://solscan.io/tx/5e8CpCYUCQT2YsrURfch3CvgUpxMJTjMevkwmVTsbm7kbd3Dy97Rt1kTFbqUXpA6uK4H46yZ6UMEdqWKpG1Drs2T?cluster=devnet) |
| Hockey | Tappara Tampere vs Lahti Pelicans | [`HN2XLmzKx8vCkYyPSJvPjT6HDXiR66r55JHDGDrFwj24`](https://solscan.io/account/HN2XLmzKx8vCkYyPSJvPjT6HDXiR66r55JHDGDrFwj24?cluster=devnet) | [Create](https://solscan.io/tx/56rtZrinWxn1m2Pyf2vB1rVgfpE83yVg9HLW5FrfjJyZx65fucnb8oAq4RcziL5ARZQjBwnahB8AbV3xLTCTRBj?cluster=devnet), [Manual](https://solscan.io/tx/2D3vaY6yWaYDakZ4UmDK64tdE3sydRFw2XoET2NFpFKMhZrwwpB6LeyT9U18nsgd6ghf7FW5EagxFoUsMVztpeWL?cluster=devnet) |
| Darts | Meeks Z. vs O Hara A. | [`HFK5gjhzmM1xYSHb6tdsk8SQoyeC9GyEwGn35h1WEDDF`](https://solscan.io/account/HFK5gjhzmM1xYSHb6tdsk8SQoyeC9GyEwGn35h1WEDDF?cluster=devnet) | [Create](https://solscan.io/tx/vVLrjyC5kaxfP8Rac3nc9QrbQhcSmFtz5nvZCxqi1oUmSzP88ERBveuipk7xwpifWPW1eJ75nwEES9aVhsCguWb?cluster=devnet), [Manual](https://solscan.io/tx/23q34e3kT1CKitcW6f19ZTGjjw1TVgnCbkxUtERaZkk9xoJnAwNj6GwCH8HJ9gVNE9LT4vASFVURMbPudmxn5qii?cluster=devnet) |
| Padel | Alfonso / Libaak vs Galán / Chingotto | [`6JAM5hi4wvHJJapRJPoHc3TXGjnEYE7fw6dy3VH2MsGR`](https://solscan.io/account/6JAM5hi4wvHJJapRJPoHc3TXGjnEYE7fw6dy3VH2MsGR?cluster=devnet) | [Create](https://solscan.io/tx/5LBgGpVh5bBWvvmBy8VyroGzMtLHEQNcpCw3oh5EtWEZQb3AVsBuxTqNNn56v451QSQLoY7V9k9jccGDqNKjuY2x?cluster=devnet), [Manual](https://solscan.io/tx/Sw76bwNL1fFz6UemHbrKhdfAb7DjrTYXWynbBMQepQeT4tgmnUvdQVrshyZezctTGgwtdavTrQpCbDaKepXAqBa?cluster=devnet) |
| Horse racing | Prix du Fer à Cheval Hurdle (Success Steps to win) | [`4izc9cBtdW8uCZfweuoV6QuG3PuPtGt1NQ1gbie6W1qk`](https://solscan.io/account/4izc9cBtdW8uCZfweuoV6QuG3PuPtGt1NQ1gbie6W1qk?cluster=devnet) | [Create](https://solscan.io/tx/4X3oLiggwTeP58rvvjMtHRA7FjPoxd1uMDjBgrq56ExCNsrnhNjs1grYKk48AuW9sfW6raP1mBkfzk7HeGwsNCcj?cluster=devnet), [Manual](https://solscan.io/tx/4iTXCyJKfgebVz4pX11caTzYfBcTr9zbQwf3wzq4ysAkjpCsUy7fxqfA8dkouYkTxnAuBR4TLw1RRSt8Bc7x3odm?cluster=devnet) |
| NFL | New England Patriots vs Minnesota Vikings | [`8t54Seq2eSSfRn36xrLbYAETTqb7sSGPmKja6QsLrm3i`](https://solscan.io/account/8t54Seq2eSSfRn36xrLbYAETTqb7sSGPmKja6QsLrm3i?cluster=devnet) | [Create](https://solscan.io/tx/wjh8PvPUxeXXvxz9KLQHzcBopgrBeNjPReboHvQbmH5FArMHKXYZ4Ap8X8rbrHY7Zd9JMDDHw7TMY872C2yjpsd?cluster=devnet), [Manual](https://solscan.io/tx/4CUHPGZaHF9TSuvyT9oZNNbJZF1YNQp6wyKnH7G68vhixyD1qowAs444KunSXgTB1bpkuEdwHbBABFaPxB31QKRy?cluster=devnet) |

### Verified automatic settlements and claim

Finalized Solana Devnet transactions verify that SimStar's scheduled settlement job automatically resolved five pools across four sports: [tennis](https://solscan.io/tx/4K5k53mtVG8ZonwkjD5LPAh1dt9DehKwAi1UPiNtp7M6JzV7YfVRG1wHmzWwyoYPJkmMeE7zztuqs9V2kqghTK5c?cluster=devnet), [darts](https://solscan.io/tx/4cUhrjP6qAaarANLBXRUKyhJpyZqW8eedQ55PKVvkAt9LtcSWoT5ZKsA9mP6KqnVwh87hqJasUQGv3ASVvSHzatK?cluster=devnet), [horse racing](https://solscan.io/tx/5g3rwLLnmsT7GfH3ngb8o7vULJY26HMZjYjtEhboeTpxzYJEX2dbnsLobxfBqKjdRqzAvDTizHEeShrYLDWt1dAU?cluster=devnet), and two basketball fixtures ([Barça Basket vs Força Lleida](https://solscan.io/tx/3hS11bDRefmPBCmKcVRWpwxqntYfx4uHsy9rMrcW6V5PkBoycU9q29eRdBKUb5J83e833o1MM65FmzsfaCsxwz3s?cluster=devnet) and [Baskonia vs Monbus Obradoiro](https://solscan.io/tx/58Rw9BvfxBax1aAShue1kTZAta43zUULxSKVncMcWQ1t3V43im8JZKCXL9MjEjd5z34WdfHgvBQ6UxQeJcX9J3oe?cluster=devnet)), in addition to the settled football market above. A separate transaction verifies a winning-share [claim of 9.51 test credits](https://solscan.io/tx/4RpXQAnBcrdEDwKpXUYHiCS8ma1uamEEfFiEUyoDfecQEWWyq1fKgcXWABurTrTeV5jWu38tngYiEJHg9eTsnbRk?cluster=devnet). No real funds were used.

![SimStar in-app settlement notifications for darts, horse racing, and basketball](docs/settlement-notifications-1.jpg)
![SimStar in-app settlement notifications for tennis and basketball](docs/settlement-notifications-2.jpg)
*In-app settlement notifications fired in SimStar Game-Day on 8 Dec 2026 after scheduled Devnet pool resolution.*

## Run the checks

1. Watch the 2:25 video above for the full flow on Desktop and Mobile: live match forecast against market prices, opening and funding a Devnet pool, manual and agent orders, and settling Spurs vs Fulham after the 1–1 final whistle.
2. Open [simstar.space/gameday](https://simstar.space/gameday) (no sign-in needed for the public slate or model track record). To view the settled Spurs–Fulham practice market directly, open [fixture 209664](https://simstar.space/gameday/209664?sport=football&practice=settlement) and click **Confirm 18+ and Unlock** on the Markets tab.
3. Run the local checks with Node.js 22 or newer (no wallet or API keys needed):

```sh
npm ci
npm test
npm run typecheck
npm run inspect
```

`npm run inspect` reads `FZPNEptKF49WCiJXHV32tDHi9VgGtFpTdLgbL52T3i3H` directly from Solana Devnet, checks the Predict Spark program and collateral mint, and prints the decoded resolution state (`"resolved": true, "winningSide": "no"`). You can pass any other Devnet market address as an argument.

## What was built during the hackathon (1–8 Dec 2026)

SimStar already existed before 1 December as a live multi-sport app (web, iOS, macOS, Google Play, and Solana dApp Store) with match stats and the Forecastr probability model across ten sports. Everything below was built during the 1–8 December hackathon window:

- **SimStar Game-Day desk & public Model Track Record:** the `/gameday` match desk comparing Forecastr probabilities against live market implied odds, plus the published public Model Track Record view surfacing Forecastr's Brier score and log-loss calibration in Game-Day.
- **Predict Spark Devnet publisher & settlement (`api/forecastr-devnet.cjs`, `shared/forecastr-devnet.mjs`):** deterministic fixture-scoped market IDs (issuer + sport + canonical fixture ID + optional question), initialize-and-fund transaction builder, 75-minute in-play football trading cutoffs, and verified-score resolution with an explicit draw-resolves-No rule for match-winner pools.
- **Browser practice wallet & order client (`src/lib/forecastrDevnet.ts`):** browser-local Devnet wallet creation, test-credit faucet requests, exact pm-AMM share simulation with `minOutput` slippage protection, position reads, and winning-share claims.
- **Bounded Agent Market Search (`src/components/ForecastrMarketScout.tsx`):** scans up to three open pools against Forecastr probabilities, ranks positive expected edge, and can place at most one 5-credit order per explicit user opt-in when the fresh quote still clears the minimum edge at `minOutput`.
- **Settlement notifications, inspector, and tests:** in-app settlement notifications opening the exact settled market, the no-signer `scripts/inspect-market.mjs` CLI, and unit tests in `tests/integration.test.cjs`.

![SimStar Game-Day Spurs vs Fulham Desktop and Mobile view](docs/gameday-match-forecast.jpg)
*SimStar Game-Day comparing Forecastr match probabilities against live market consensus on Desktop and Mobile.*

## Why PREDICT pm-AMM

We integrated the deployed [Predict Spark pm-AMM](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) rather than building a custom order book, constant-product pool, or parimutuel pot:

- **Time-decaying liquidity matches short, fixed-clock sports events.** SimStar Game-Day covers ten sports, with live Devnet practice pools verified above across nine of them (football, basketball, tennis, EAFC, hockey, darts, padel, horse racing, and NFL). Every fixture has a fixed start time or match clock, including a 75-minute in-play cutoff for football match-winner pools. The deployed Predict Spark program implements Paradigm's dynamic pm-AMM where effective liquidity decreases with time remaining (L₀√(T − t)), so prices sharpen toward 0 or 1 as the cutoff approaches instead of leaving flat liquidity exposed to stale-price sniping.
- **Always-on quotes across long-tail sports and fixtures (vs order books).** Outside marquee headline matches, most fixtures across ten sports have no resting makers on a CLOB. With the pm-AMM, a single 50-credit deposit gives immediate two-sided quotes for any verified fixture or Yes/No match question.
- **Clean binary resolution (vs constant-product AMMs).** Standard `x * y = k` pools have no expiry or settlement state and misprice binary outcomes near 0 and 1. Here, resolution (`winningSide`) and 1:1 claims are native program state.
- **Live pricing and early exit (vs parimutuel).** Parimutuel pots cannot quote an exact share count upfront or let traders exit before full time. The pm-AMM lets both manual users and the agent simulate exact shares, enforce `minOutput`, and trade in-play.

**Current scope and trade-offs:** pools run on Solana Devnet with test credits of zero monetary value, and market resolution is currently submitted by the configured SimStar Devnet issuer from our verified sports feed rather than a trustless on-chain oracle.

## Why Solana

- **Small orders during live play.** A 5-credit order placed mid-match only makes sense when confirmation takes under a second and fees stay a fraction of a cent. Slower finality or dollar-level gas makes both human in-play trades and bounded 5-credit agent orders unworkable.
- **Existing distribution.** SimStar already ships a dedicated Solana dApp Store build alongside web, iOS, macOS, and Google Play, so Game-Day brings sports fans who already use SimStar directly into Solana prediction markets without asking them to learn a standalone DeFi terminal first.

## How the integration works

SimStar's sports data feeds, forecasting engine, and main application are operated separately in our private product repository; this public repository contains the complete Solana / Predict Spark integration slice and its runnable test harness:

- `api/forecastr-devnet.cjs`: derives the market for a fixture, builds the initialize-and-fund transaction, and resolves eligible markets from verified results. The host supplies `fetchFixture` and `fetchResult` adapters (plus `validateQuestion` / `fetchQuestionResult` for custom questions).
- `src/lib/forecastrDevnet.ts`: creates a browser-local Devnet practice wallet, requests test credits, simulates orders, submits with `minOutput` after confirmation, reads positions, and builds claims.
- `src/components/ForecastrMarketScout.tsx`: compares up to three open pools against host-supplied probabilities and executes at most one 5-credit order per opt-in when the fresh quote meets the minimum expected edge.
- `shared/forecastr-devnet.mjs`: pins the Devnet program and collateral addresses and defines canonical fixture identity, quote eligibility, and settlement rules.
- `scripts/inspect-market.mjs`: read-only Devnet inspector that decodes any Predict Spark market account with no signer.

## Market lifecycle

| Stage | What happens |
| --- | --- |
| Open and fund | The host authenticates the request and verifies the fixture, scheduled kickoff, and optional match question. The publisher derives the market address from the issuer, sport, fixture, and question. The wallet supplies test collateral in the initialize-and-fund transaction. |
| Trade | Eligible football match-winner pools can open before or during the match. Trading closes 75 minutes after scheduled kickoff, and opening a pool requires enough time for the program's minimum duration and confirmation. The chain enforces the closing timestamp set at creation; Game-Day displays it and stops offering orders early if the match ends or play is suspended. |
| Await settlement | After the on-chain close, the host checks the official match result. Unresolved or retired/abandoned fixtures remain pending and are retried by the settlement job. |
| Settle and claim | The issuer resolves the pool from the verified final score. For "Will the home team win?", a draw resolves **No**. Wallets then check balances and claim winning shares. |

Question markets and non-football sports close at scheduled kickoff. Existing pool addresses and cutoffs stay as originally recorded, including the Spurs–Fulham demo and its receipts.

## Host integration

1. Supply a canonical fixture through `fetchFixture(id)` (ID, status, scheduled start) and `fetchResult(id, fixture)` with a verified final score or winner. For supported Yes/No questions, supply `validateQuestion` and `fetchQuestionResult`.
2. Configure a dedicated Devnet issuer: set `FORECASTR_DEVNET_AUTHORITY` on the server and expose the same public key to the client. Load the signer from `FORECASTR_DEVNET_SIGNER` or `FORECASTR_DEVNET_SIGNER_FILE` on the server only. Never ship signer keys to the browser or commit them to source control.
3. Call `syncForecastrMarket` to prepare the opening transaction and run settlement checks. Opening accepts a user-funded Devnet wallet; settlement uses the issuer. Re-running on an already-resolved market returns its recorded outcome.
4. Use `loadPracticeMarket` to verify the pool's issuer and collateral mint. Simulate with `preparePracticeOrder` and submit with `confirmPracticeOrder` only after explicit user approval. The market scout checks up to three candidates and submits at most one 5-credit order per opt-in.
5. Inspect pools and receipts on [Solana Devnet Explorer](https://explorer.solana.com/?cluster=devnet) against the deployed [Predict Spark program](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet).

## License

MIT. See [LICENSE](LICENSE).
