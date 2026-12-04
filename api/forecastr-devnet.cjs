'use strict'

const { readFileSync } = require('node:fs')
const { isFinalSportResult, isNonResult } = require('./forecast-settlement.cjs')

function devnetWallet(Keypair, env) {
  const source = env.FORECASTR_DEVNET_SIGNER || (env.FORECASTR_DEVNET_SIGNER_FILE
    ? readFileSync(env.FORECASTR_DEVNET_SIGNER_FILE, 'utf8') : '')
  if (!source) throw new Error('Set a dedicated Forecastr Devnet signer')
  const bytes = JSON.parse(source)
  if (!Array.isArray(bytes) || bytes.length !== 64 || bytes.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error('Invalid Devnet signer')
  }
  return Keypair.fromSecretKey(Uint8Array.from(bytes))
}

async function openDevnetClient(env = process.env, signal) {
  const { AnchorProvider, Wallet } = require('@anchor-lang/core')
  const { Connection, Keypair, PublicKey } = require('@solana/web3.js')
  const { PmAmmClient } = require('@pm-amm/sdk')
  const { PRACTICE_RPC, PRACTICE_PROGRAM, PRACTICE_COLLATERAL } = await import('../shared/forecastr-devnet.mjs')
  const signer = devnetWallet(Keypair, env)
  const authorities = [env.FORECASTR_DEVNET_AUTHORITY, env.VITE_FORECASTR_DEVNET_AUTHORITY].filter(Boolean)
  if (authorities.some(expected => signer.publicKey.toBase58() !== expected)) throw new Error('Devnet signer differs from the listed authority')
  const connection = new Connection(PRACTICE_RPC, {
    commitment: 'confirmed',
    disableRetryOnRateLimit: true,
    fetch: (url, options) => fetch(url, { ...options, signal }),
  })
  const provider = new AnchorProvider(connection, new Wallet(signer), { commitment: 'confirmed', preflightCommitment: 'confirmed' })
  if (signal) {
    provider.sendAndConfirm = async (transaction, signers = []) => {
      signal.throwIfAborted()
      const block = await connection.getLatestBlockhash('confirmed')
      transaction.recentBlockhash = block.blockhash
      transaction.feePayer = signer.publicKey
      transaction.sign(signer, ...signers)
      const raw = transaction.serialize()
      const signature = await connection.sendRawTransaction(raw, { preflightCommitment: 'confirmed' })
      const confirmation = await connection.confirmTransaction({ ...block, signature, abortSignal: signal }, 'confirmed')
      if (confirmation.value.err) throw new Error('The Devnet transaction was rejected')
      return signature
    }
  }
  return PmAmmClient.fromProvider(provider, new PublicKey(PRACTICE_PROGRAM), new PublicKey(PRACTICE_COLLATERAL))
}

async function syncForecastrMarket({ client, fixtureId, sport = 'football', question = '', fetchFixture, fetchResult, fetchQuestionResult, validateQuestion, create, createOnly = false, funder, credits, now = Date.now(), assertActive = () => {} }) {
  const { ComputeBudgetProgram, PublicKey, Transaction } = require('@solana/web3.js')
  const { CU } = require('@pm-amm/sdk')
  const { practiceFixtureId, practiceMarketId, practiceMarketName, practiceInPlay, practiceTradingClose, practiceMarketKickoff, practiceOutcome, PRACTICE_SPORTS, PRACTICE_MIN_DURATION, PRACTICE_RESULT_WINDOW_MS } = await import('../shared/forecastr-devnet.mjs')
  const id = practiceFixtureId(fixtureId, sport)
  if (!id || !PRACTICE_SPORTS.includes(sport)) throw new Error('A canonical match is required')
  const authority = client.walletPubkey()
  const marketId = await practiceMarketId(authority.toBase58(), id, sport, question)
  const address = client.marketPda(marketId)
  const market = await client.fetchMarket(address)
  const result = (status, extra = {}) => ({ fixtureId: id, address: address.toBase58(), status, ...extra })

  if (market && (!market.authority.equals(authority) || !market.collateralMint.equals(client.collateralMint))) {
    throw new Error('The fixture address is occupied by a different authority or collateral')
  }
  if (market?.resolved) return result('resolved', { side: market.winningSide === 1 ? 'yes' : 'no' })
  if (!market && !create) return result('not-created')
  if (market && now < market.endTs.toNumber() * 1000) return result('open')
  if (market && createOnly) return result('closed')

  const fixture = await fetchFixture(id)
  if (!fixture || String(fixture.id) !== id) return result('fixture-unavailable')
  const state = String(fixture.status || '').trim().toLowerCase()
  const kickoff = Date.parse(fixture.event_date || fixture.scheduled_at || fixture.start_time || fixture.match_date || fixture.date || '')

  const cancelled = ['cancelled', 'canceled', 'abandoned', 'void'].includes(state)
  const finished = isFinalSportResult(fixture)
    || (sport === 'football' && !isNonResult(fixture) && String(fixture.period || '').trim().toLowerCase() === 'ft')

  if (!market) {
    if (question && (!validateQuestion || !await validateQuestion(sport, fixture, question))) return result('fixture-unavailable')
    const inPlayAllowed = practiceInPlay(sport, question)
    const tradingClose = practiceTradingClose(kickoff, sport, question)
    const preMatchState = ['notstarted', 'not started', 'scheduled', 'upcoming', 'ns', 'timed'].includes(state)
    const blockedState = cancelled || finished || ['postponed', 'retired', 'walkover'].includes(state)
    if ((!inPlayAllowed && !preMatchState) || blockedState
      || !Number.isFinite(kickoff) || tradingClose - now < (PRACTICE_MIN_DURATION + 15) * 1000) return result('closed')
    assertActive()
    const depositor = funder ? new PublicKey(funder) : authority
    if (funder && (!Number.isInteger(credits) || credits < 5 || credits > 1000)) throw new Error('Choose 5–1,000 test credits.')
    const instructions = [
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      await client.ix.initializeMarket({ authority, marketId, endTs: Math.floor(tradingClose / 1000), name: practiceMarketName(id, sport, question), initialPriceBps: 5000 }),
      await client.ix.depositLiquidity({ signer: depositor, market: address, amount: (funder ? credits : 50) * 1_000_000 }),
    ]
    if (funder) {
      const block = await client.connection.getLatestBlockhash('confirmed')
      const tx = new Transaction({ ...block, feePayer: depositor }).add(...instructions)
      const partial = await client.requireProvider().wallet.signTransaction(tx)
      return result('ready', {
        transaction: partial.serialize({ requireAllSignatures: false }).toString('base64'),
        lastValidBlockHeight: block.lastValidBlockHeight,
      })
    }
    const signature = await client.sendIxs(instructions)
    return result('created', { signature })
  }

  const originalKickoff = practiceMarketKickoff(market.name, market.endTs.toNumber() * 1000, id, sport, question)
  const canResolve = finished && !cancelled && now < originalKickoff + PRACTICE_RESULT_WINDOW_MS
  const answer = canResolve && question ? await fetchQuestionResult(id, fixture) : null
  const score = canResolve && !question ? await fetchResult(id, fixture) : null
  const side = answer === 'yes' || answer === 'no' ? answer : practiceOutcome(score, now, originalKickoff, cancelled)
  if (!side) return result('awaiting-result')
  assertActive()
  const signature = await client.send.resolveMarket(address, side)
  return result('settled', { side, signature })
}

module.exports = { openDevnetClient, syncForecastrMarket }
