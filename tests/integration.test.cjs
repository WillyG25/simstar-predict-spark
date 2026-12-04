const assert = require('node:assert/strict')
const test = require('node:test')
const { PublicKey } = require('@solana/web3.js')
const { syncForecastrMarket } = require('../api/forecastr-devnet.cjs')

test('agent execution picks one bounded order with a live quote and positive minimum edge', async () => {
  const { executablePracticeQuote, PRACTICE_AGENT_CREDITS } = await import('../shared/forecastr-devnet.mjs')
  const eligible = { minimumEdge: 0.12, quote: { amount: PRACTICE_AGENT_CREDITS, expiresAt: 80 } }
  const skipped = [
    { ...eligible, quote: { ...eligible.quote, expiresAt: 70 } },
    { ...eligible, quote: { ...eligible.quote, amount: 10 } },
    { ...eligible, minimumEdge: 0 },
  ]
  assert.equal(executablePracticeQuote([...skipped, eligible, eligible], 70), eligible)
  assert.equal(executablePracticeQuote(skipped, 70), null)
})

test('practice markets use stable fixture identities and wait for a verified score', async () => {
  const { practiceMarketId, practiceOutcome, PRACTICE_RESULT_WINDOW_MS } = await import('../shared/forecastr-devnet.mjs')
  assert.equal(await practiceMarketId('issuer', 'bsd_42'), await practiceMarketId('issuer', '42'))
  assert.notEqual(await practiceMarketId('issuer', '42'), await practiceMarketId('other-issuer', '42'))
  assert.notEqual(await practiceMarketId('issuer', '42'), await practiceMarketId('issuer', '42', 'tennis'))
  assert.notEqual(await practiceMarketId('issuer', '42'), await practiceMarketId('issuer', '42', 'football', 'both'))
  assert.equal(practiceOutcome({ home_score: 2, away_score: 0 }, 10, 20), null)
  assert.equal(practiceOutcome({ home_score: 2, away_score: 0 }, 21, 20), 'yes')
  assert.equal(practiceOutcome({ home_score: 1, away_score: 1, penalty_home_score: 7 }, 21, 20), 'no')
  assert.equal(practiceOutcome(null, 21, 20), null)
  assert.equal(practiceOutcome(null, 21, 20, true), 'no')
  assert.equal(practiceOutcome(null, 20 + PRACTICE_RESULT_WINDOW_MS, 20), 'no')
})

test('practice market creates and funds once and resolves only after the cutoff', async () => {
  const now = Date.parse('2026-12-02T13:00:00Z')
  const kickoff = now + 360_000
  const authority = PublicKey.unique()
  const collateralMint = PublicKey.unique()
  const close = kickoff + 75 * 60_000
  const state = { authority, collateralMint, endTs: { toNumber: () => close / 1000 }, name: [], resolved: false }
  const calls = []
  let created = false
  let fixtureStatus = 'notstarted'
  const fakeClient = {
    walletPubkey: () => authority,
    marketPda: () => PublicKey.unique(),
    collateralMint,
    fetchMarket: async () => created ? state : null,
    sendIxs: async () => { created = true; return 'create-signature' },
    ix: {
      initializeMarket: async params => {
        state.name = [...Buffer.from(params.name), 0, 0]
        calls.push(['initialize', params.endTs, params.initialPriceBps])
        return {}
      },
      depositLiquidity: async params => { calls.push(['seed', params.amount]); return {} },
    },
    send: { resolveMarket: async (_address, side) => { calls.push(['resolve', side]); return 'settle-signature' } },
  }
  const options = {
    client: fakeClient, fixtureId: '42', create: true, now,
    fetchFixture: async () => ({ id: 42, status: fixtureStatus, event_date: new Date(kickoff).toISOString() }),
    fetchResult: async () => ({ home_score: 2, away_score: 0 }),
  }
  fixtureStatus = 'inprogress'
  assert.equal((await syncForecastrMarket({ ...options, sport: 'tennis', now: kickoff + 1 })).status, 'closed')
  assert.equal((await syncForecastrMarket({ ...options, question: 'both', validateQuestion: () => true, now: kickoff + 1 })).status, 'closed')
  assert.equal((await syncForecastrMarket({ ...options, now: close - 1 })).status, 'closed')
  fixtureStatus = 'finished'
  assert.equal((await syncForecastrMarket({ ...options, now: kickoff + 1 })).status, 'closed')
  fixtureStatus = 'inprogress'
  assert.equal((await syncForecastrMarket({ ...options, now: kickoff + 1 })).status, 'created')
  assert.deepEqual(calls, [['initialize', close / 1000, 5000], ['seed', 50_000_000]])
  assert.equal((await syncForecastrMarket(options)).status, 'open')
  assert.equal((await syncForecastrMarket({ ...options, now: kickoff + 1 })).status, 'open')
  assert.equal((await syncForecastrMarket({ ...options, now: close })).status, 'awaiting-result')
  fixtureStatus = 'finished'
  assert.equal((await syncForecastrMarket({ ...options, now: close })).status, 'settled')
  assert.deepEqual(calls.at(-1), ['resolve', 'yes'])
  // Existing pools and special questions retain their original cutoff.
  state.name = [...Buffer.from('Forecastr football 42')]
  state.endTs = { toNumber: () => kickoff / 1000 }
  assert.equal((await syncForecastrMarket({ ...options, now: kickoff })).status, 'settled')
  const question = await syncForecastrMarket({ ...options, question:'both', validateQuestion: () => true, now:kickoff + 1,
    fetchResult: async () => { assert.fail('A question market uses the question result') },
    fetchQuestionResult: async (_id, event) => {
      assert.equal(event.id, 42)
      return 'no'
    },
  })
  assert.equal(question.side, 'no')
  const hockey = await syncForecastrMarket({ ...options, sport:'hockey', now:kickoff+1,
    fetchResult: async () => ({ home_score:2, away_score:2, winner_side:'home' }),
  })
  assert.equal(hockey.side, 'yes')
  fixtureStatus = 'retired'
  const retired = await syncForecastrMarket({ ...options, sport:'tennis', now:kickoff+1,
    fetchResult: async () => assert.fail('A retirement must not settle from a partial score'),
  })
  assert.equal(retired.status, 'awaiting-result')
})


test('in-play closing policy preserves kickoff, question, sport, and legacy boundaries', async () => {
  const { practiceMarketKickoff, practiceMarketName, practiceTradingClose, practiceTradingOpen } = await import('../shared/forecastr-devnet.mjs')
  const kickoff = 1_800_000_000_000
  const close = practiceTradingClose(kickoff, 'football', '')
  const label = [...Buffer.from(practiceMarketName('42', 'football')), 0]
  assert.equal(close, kickoff + 75 * 60_000)
  assert.equal(practiceMarketKickoff(label, close, '42', 'football', ''), kickoff)
  assert.equal(practiceMarketKickoff('Forecastr football 42', kickoff, '42', 'football', ''), kickoff)
  assert.equal(practiceTradingClose(kickoff, 'football', 'both'), kickoff)
  assert.equal(practiceTradingClose(kickoff, 'tennis', ''), kickoff)
  assert.equal(practiceTradingOpen(false, close, false, kickoff), true)
  assert.equal(practiceTradingOpen(false, close, true, kickoff + 1), false)
  assert.equal(practiceTradingOpen(true, close, false, kickoff + 1), false)
  assert.equal(practiceTradingOpen(false, close, false, close), false)
})
