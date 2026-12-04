import './forecastrDevnetBuffer'
import { AnchorProvider } from '@anchor-lang/core'
import { PmAmmClient, CU, type LpPositionAccount, type MarketAccount } from '@pm-amm/sdk'
import { AccountLayout, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction, TransactionMessage, VersionedTransaction } from '@solana/web3.js'
import { Buffer } from 'buffer'
import { PRACTICE_COLLATERAL, PRACTICE_FAUCET, PRACTICE_PROGRAM, PRACTICE_RPC, PRACTICE_SPORTS, practiceFixtureId, practiceMarketId } from '../../shared/forecastr-devnet.mjs'
import type { PracticeMatchParticipants } from './practiceTypes'

const WALLET_KEY = 'simstar_forecastr_devnet_wallet_v1'
const POSITIONS_KEY = 'simstar_forecastr_devnet_matches_v1'
const ALERTS_KEY = 'simstar_forecastr_devnet_alerts_v1'
export const PRACTICE_POSITIONS_CHANGED = 'simstar:practice-positions-changed'
export const PRACTICE_MARKET_SETTLED = 'simstar:practice-market-settled'
const UNIT = 1_000_000
const mint = new PublicKey(PRACTICE_COLLATERAL)
const programId = new PublicKey(PRACTICE_PROGRAM)
const connection = new Connection(PRACTICE_RPC, {
  commitment: 'confirmed',
  disableRetryOnRateLimit: true,
  fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(12_000) }),
})
const reader = PmAmmClient.readOnly(connection, programId, mint)

type Side = 'yes' | 'no'
export interface PracticeFixtureReference extends PracticeMatchParticipants { id: string; sport?: string; question?: string; title: string; path: string; wallet: string; boughtSides?: Side[] }
export interface PracticeMarket { key: PublicKey; account: MarketAccount }
export interface PracticeBalances { funds: number; yes: number; no: number; feeLamports: number; liquidityCredits: number; pendingLiquidity: boolean }
export interface PracticeQuote {
  market: string
  side: Side
  amount: number
  shares: number
  minOutput: number
  wallet: string
  expiresAt: number
}
export interface PracticePosition extends PracticeFixtureReference {
  yes: number
  no: number
  resolved: boolean
  winShares: number
  winningSide?: Side
  pickedSide?: Side
  liquidityCredits: number
  pendingLiquidity: boolean
}

function readLiquidity(info: { owner: PublicKey; data: Buffer } | null, account: MarketAccount) {
  const lp = info?.owner.equals(programId) ? reader.program.coder.accounts.decode<LpPositionAccount>('lpPosition', info.data) : null
  const pending = lp && (lp.excessYes?.gtn(0) || lp.excessNo?.gtn(0)
    || (lp.shares.gtn(0) && (account.cumYesPerShare.gt(lp.yesPerShareCheckpoint) || account.cumNoPerShare.gt(lp.noPerShareCheckpoint))))
  return { liquidityCredits: lp ? Number(lp.collateralDeposited.toString()) / UNIT : 0, pendingLiquidity: Boolean(pending) }
}

export function readPracticeWallet() {
  const raw = localStorage.getItem(WALLET_KEY)
  return raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))) : null
}

export function createPracticeWallet() {
  const existing = readPracticeWallet()
  if (existing) return existing
  const wallet = Keypair.generate()
  localStorage.setItem(WALLET_KEY, JSON.stringify([...wallet.secretKey]))
  return wallet
}

export function readPracticeMatches(): PracticeFixtureReference[] {
  try {
    const rows = JSON.parse(localStorage.getItem(POSITIONS_KEY) || '[]')
    const owner = readPracticeWallet()?.publicKey.toBase58()
    return owner && Array.isArray(rows) ? rows.filter(row => row?.wallet === owner && /^\/gameday\/(?:[1-9]\d*|[0-9a-f-]{36})(?:\?|$)/.test(row?.path)).slice(0, 24) : []
  } catch { return [] }
}

export function rememberPracticeMatch(fixture: Omit<PracticeFixtureReference, 'wallet' | 'boughtSides'>, wallet: Keypair, boughtSide?: Side) {
  try {
    const rows = readPracticeMatches()
    const sameMarket = (row: PracticeFixtureReference) => row.id === fixture.id
      && (row.sport || 'football') === (fixture.sport || 'football') && row.question === fixture.question
    const previous = rows.find(sameMarket)
    const sides = previous?.boughtSides ?? (previous ? undefined : [])
    const boughtSides = sides && boughtSide ? [...new Set([...sides, boughtSide])] : sides
    const match = { ...fixture, wallet: wallet.publicKey.toBase58(), boughtSides }
    localStorage.setItem(POSITIONS_KEY, JSON.stringify([match, ...rows.filter(row => !sameMarket(row))].slice(0, 24)))
    window.dispatchEvent(new Event(PRACTICE_POSITIONS_CHANGED))
  } catch { /* The on-chain position remains readable on its match. */ }
}

export async function loadPracticePositions(authority: string, sport?: string): Promise<PracticePosition[]> {
  const owner = readPracticeWallet()?.publicKey
  const matches = readPracticeMatches().filter(row => !sport || (row.sport || 'football') === sport)
  if (!owner || !matches.length) return []
  const issuer = new PublicKey(authority)
  const markets = await Promise.all(matches.map(async row => reader.marketPda(await practiceMarketId(authority, row.id, row.sport || 'football', row.question))))
  const addresses = markets.flatMap(key => [
    key, ...[reader.yesMint(key), reader.noMint(key)].map(token => getAssociatedTokenAddressSync(token, owner)), reader.lpPosition(key, owner),
  ])
  const accounts = await connection.getMultipleAccountsInfo(addresses, 'confirmed')
  return matches.flatMap((row, index) => {
    const [info, yesAccount, noAccount, lp] = accounts.slice(index * 4, index * 4 + 4)
    if (!info?.owner.equals(programId)) return []
    const account = reader.program.coder.accounts.decode<MarketAccount>('market', info.data)
    if (!account.authority.equals(issuer) || !account.collateralMint.equals(mint)) return []
    const yes = tokenBalance(yesAccount) / UNIT
    const no = tokenBalance(noAccount) / UNIT
    const winningSide = account.winningSide === 1 ? 'yes' : account.winningSide === 2 ? 'no' : undefined
    const pickedSide = row.boughtSides ? (row.boughtSides.length === 1 ? row.boughtSides[0] : undefined)
      : yes > 0 && no === 0 ? 'yes' : no > 0 && yes === 0 ? 'no' : undefined
    const winShares = winningSide === 'yes' ? yes : winningSide === 'no' ? no : 0
    const liquidity = readLiquidity(lp, account)
    return yes || no || liquidity.liquidityCredits
      ? [{ ...row, yes, no, resolved: account.resolved, winningSide, pickedSide, winShares, ...liquidity }] : []
  })
}

export async function loadPublishedPracticeMarkets(authority: string, configuredKeys: string[]) {
  const issuer = new PublicKey(authority)
  const held = new Set(readPracticeMatches().map(row => `${row.sport || 'football'}:${row.id}/${row.question || ''}`))
  const fixtures = configuredKeys.slice(0, 24).flatMap(configured => {
    const [key, question = ''] = configured.split('/')
    const [sport, rawId] = key.includes(':') ? key.split(':') : ['football', key]
    const id = practiceFixtureId(rawId, sport)
    return id && PRACTICE_SPORTS.includes(sport) && !held.has(`${sport}:${id}/${question}`) ? [{ id, sport, question }] : []
  })
  if (!fixtures.length) return []
  const addresses = await Promise.all(fixtures.map(row => practiceMarketId(authority, row.id, row.sport, row.question)
    .then(id => reader.marketPda(id))))
  const accounts = await connection.getMultipleAccountsInfo(addresses, 'confirmed')
  return fixtures.flatMap((row, index) => {
    const info = accounts[index]
    if (!info?.owner.equals(programId)) return []
    const account = reader.program.coder.accounts.decode<MarketAccount>('market', info.data)
    if (!account.authority.equals(issuer) || !account.collateralMint.equals(mint)) return []
    return [{
      ...row,
      status: account.resolved ? 'resolved' as const : account.endTs.toNumber() * 1000 > Date.now() ? 'open' as const : 'closed' as const,
      winningSide: account.winningSide === 1 ? 'yes' as const : account.winningSide === 2 ? 'no' as const : undefined,
    }]
  })
}

export function newPracticeSettlements(positions: PracticePosition[]) {
  const raw = localStorage.getItem(ALERTS_KEY)
  const keys: string[] = raw ? JSON.parse(raw) : []
  const key = (row: PracticePosition) => [row.wallet, row.sport !== 'football' && row.sport, row.id, row.question].filter(Boolean).join(':')
  const settled = positions.filter(row => row.resolved && !keys.includes(key(row)))
  if (settled.length) {
    localStorage.setItem(ALERTS_KEY, JSON.stringify([...settled.map(key), ...keys].slice(0, 72)))
  }
  return settled
}

export async function loadPracticeMarket(authority: string, id: string, sport = 'football', question = ''): Promise<PracticeMarket | null> {
  const key = reader.marketPda(await practiceMarketId(authority, id, sport, question))
  const account = await reader.fetchMarket(key)
  if (!account) return null
  if (!account.authority.equals(new PublicKey(authority)) || !account.collateralMint.equals(mint)) {
    throw new Error('This fixture’s practice market could not be verified.')
  }
  return { key, account }
}

const tokenBalance = (account: { data: Buffer; owner: PublicKey } | null) => (
  account ? Number(AccountLayout.decode(account.data).amount) : 0
)

export async function loadPracticeBalances(market: PracticeMarket, wallet: Keypair): Promise<PracticeBalances> {
  const addresses = [mint, market.account.yesMint, market.account.noMint].map(token => getAssociatedTokenAddressSync(token, wallet.publicKey))
  const [creditAccount, yesAccount, noAccount, feeAccount, lpAccount] = await connection.getMultipleAccountsInfo(
    [...addresses, wallet.publicKey, reader.lpPosition(market.key, wallet.publicKey)], 'confirmed',
  )
  return {
    funds: tokenBalance(creditAccount) / UNIT,
    yes: tokenBalance(yesAccount) / UNIT,
    no: tokenBalance(noAccount) / UNIT,
    feeLamports: feeAccount?.lamports ?? 0,
    ...readLiquidity(lpAccount, market.account),
  }
}

export async function fundPracticeWallet(wallet: Keypair) {
  const response = await fetch(PRACTICE_FAUCET, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wallet: wallet.publicKey.toBase58() }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    throw new Error(response.status === 429 ? 'Test credits were already requested recently. Check your balance before trying again.' : 'Test credits are temporarily unavailable. Try again shortly.')
  }
  const result = await response.json()
  if (!result?.ok) throw new Error('The faucet did not confirm your request. Check your balance before trying again.')
}

function signingClient(keypair: Keypair) {
  const sign = <T extends Transaction | VersionedTransaction>(tx: T) => {
    if (tx instanceof VersionedTransaction) tx.sign([keypair])
    else tx.partialSign(keypair)
    return tx
  }
  const wallet = {
    publicKey: keypair.publicKey,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T) => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => txs.map(sign),
  }
  return PmAmmClient.fromProvider(new AnchorProvider(connection, wallet, { commitment: 'confirmed' }), programId, mint)
}

async function swapInstructions(market: PracticeMarket, owner: PublicKey, side: Side, amount: number, minimum: number) {
  const { yesMint, noMint, authority } = market.account
  const direction = side === 'yes' ? 'usdcToYes' : 'usdcToNo'
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
    ...[yesMint, noMint].map(token => createAssociatedTokenAccountIdempotentInstruction(
      owner, getAssociatedTokenAddressSync(token, owner), owner, token,
    )),
    createAssociatedTokenAccountIdempotentInstruction(
      owner, getAssociatedTokenAddressSync(mint, authority), authority, mint,
    ),
    await reader.ix.swap({ signer: owner, market: market.key, direction, amountIn: amount, minOutput: minimum, creatorAuthority: authority }),
  ]
}

export async function preparePracticeOrder(market: PracticeMarket, wallet: Keypair, side: Side, amount: number): Promise<PracticeQuote> {
  if (!Number.isInteger(amount) || amount < 1 || amount > 10) throw new Error('Choose 1–10 test credits.')
  if (market.account.resolved || market.account.endTs.toNumber() * 1000 <= Date.now()) throw new Error('This practice market is closed.')
  const owner = wallet.publicKey
  const targetMint = side === 'yes' ? market.account.yesMint : market.account.noMint
  const targetAta = getAssociatedTokenAddressSync(targetMint, owner)
  const [instructions, before, block] = await Promise.all([
    swapInstructions(market, owner, side, amount * UNIT, 1),
    connection.getAccountInfo(targetAta, 'confirmed'),
    connection.getLatestBlockhash('confirmed'),
  ])
  const message = new TransactionMessage({ payerKey: owner, recentBlockhash: block.blockhash, instructions }).compileToV0Message()
  const { value } = await connection.simulateTransaction(new VersionedTransaction(message), {
    commitment: 'confirmed', sigVerify: false, accounts: { encoding: 'base64', addresses: [targetAta.toBase58()] },
  })
  const after = value.accounts?.[0]?.data?.[0]
  if (value.err || !after) throw new Error('This order is unavailable. Check your test credits and try a smaller amount.')
  const output = Number(AccountLayout.decode(Buffer.from(after, 'base64')).amount) - tokenBalance(before)
  if (output <= 0) throw new Error('There is too little liquidity for this order.')
  return {
    market: market.key.toBase58(), side, amount, shares: output / UNIT, minOutput: Math.max(1, Math.floor(output * 0.98)),
    wallet: owner.toBase58(), expiresAt: Date.now() + 15_000,
  }
}

export async function confirmPracticeOrder(market: PracticeMarket, wallet: Keypair, quote: PracticeQuote) {
  if (quote.market !== market.key.toBase58() || quote.wallet !== wallet.publicKey.toBase58()
    || quote.expiresAt < Date.now() || market.account.endTs.toNumber() * 1000 <= Date.now()) {
    throw new Error('This quote expired. Refresh it before placing your order.')
  }
  return signingClient(wallet).sendIxs(await swapInstructions(market, wallet.publicKey, quote.side, quote.amount * UNIT, quote.minOutput))
}

export function claimPracticePosition(market: PracticeMarket, wallet: Keypair) {
  return signingClient(wallet).send.claimWinnings(market.key)
}

export function claimPracticeLiquidity(market: PracticeMarket, wallet: Keypair) {
  return signingClient(wallet).send.claimLpResiduals(market.key)
}

export async function openFundedPracticeMarket(wallet: Keypair, transaction: string, lastValidBlockHeight: number) {
  const tx = Transaction.from(Buffer.from(transaction, 'base64'))
  if (!tx.feePayer?.equals(wallet.publicKey) || !tx.recentBlockhash || !Number.isSafeInteger(lastValidBlockHeight)) {
    throw new Error('This market request is invalid. Refresh the match.')
  }
  tx.partialSign(wallet)
  const signature = await connection.sendRawTransaction(tx.serialize(), { preflightCommitment: 'confirmed' })
  const confirmation = await connection.confirmTransaction({ signature, blockhash: tx.recentBlockhash, lastValidBlockHeight, abortSignal: AbortSignal.timeout(20_000) }, 'confirmed')
  if (confirmation.value.err) throw new Error('This market transaction was rejected.')
  return signature
}

export function practiceExplorer(path: 'tx' | 'account', id: string) {
  return `https://solscan.io/${path}/${encodeURIComponent(id)}?cluster=devnet`
}
