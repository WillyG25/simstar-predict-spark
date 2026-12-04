export const PRACTICE_PROGRAM = 'GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y'
export const PRACTICE_COLLATERAL = '3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ'
export const PRACTICE_RPC = 'https://api.devnet.solana.com'
export const DEVNET_SOL_FAUCET = 'https://faucet.solana.com/'
export const PRACTICE_FAUCET = 'https://pm-amm-devnet.vercel.app/api/faucet'
export const PRACTICE_MIN_DURATION = 300
export const PRACTICE_RESULT_WINDOW_MS = 7 * 86400_000
export const PRACTICE_AGENT_CREDITS = 5
export const FOOTBALL_PRACTICE_LIVE_MINUTES = 75
const FOOTBALL_PRACTICE_LIVE_MS = FOOTBALL_PRACTICE_LIVE_MINUTES * 60_000
const LIVE_FOOTBALL_MARKET_PREFIX = 'Forecastr live football '

export function practiceInPlay(sport = 'football', question = '') {
  return sport === 'football' && !question
}

export function practiceTradingClose(kickoff, sport, question) {
  return kickoff + (practiceInPlay(sport, question) ? FOOTBALL_PRACTICE_LIVE_MS : 0)
}

export function practiceMarketName(id, sport, question = '') {
  return practiceInPlay(sport, question)
    ? LIVE_FOOTBALL_MARKET_PREFIX + id
    : `Forecastr ${sport} ${id}${question ? ` ${question}` : ''}`
}

export function practiceMarketKickoff(name, close, id, sport, question) {
  const label = Array.isArray(name) || name instanceof Uint8Array
    ? new TextDecoder().decode(Uint8Array.from(name)).replace(/\0+$/, '')
    : name
  return practiceInPlay(sport, question) && label === LIVE_FOOTBALL_MARKET_PREFIX + id
    ? close - FOOTBALL_PRACTICE_LIVE_MS
    : close
}


export function practiceTradingOpen(resolved, close, fixtureClosed = false, now = Date.now()) {
  return !resolved && !fixtureClosed && Number.isFinite(close) && close > now
}

export function executablePracticeQuote(ranked, now = Date.now()) {
  return ranked.find(item => item.quote.amount === PRACTICE_AGENT_CREDITS
    && item.minimumEdge > 0 && item.quote.expiresAt > now) ?? null
}
export const PRACTICE_SPORTS = ['football', 'basketball', 'hockey', 'tennis', 'darts', 'csgo', 'ultimate']

export function practiceChatRequest(value) {
  const text = String(value || '').trim().replace(/^assign (?:my|the) agent to\s+/i, '')
  const request = text.match(/^(?:(?:please|i want to|i would like to|can you)\s+)?(create|prepare|open|review|analyse|analyze)\s+(?:a\s+|the\s+)?(?:forecastr\s+)?(?:(?:practice|devnet|prediction)\s+)?market(?:\s+(?:for|on)\s+(.+?))?\s*[?.]?$/i)
  if (!request) return null
  const [, verb, subject = ''] = request
  return { create: /^(create|prepare)$/i.test(verb), teams: practiceMatchParticipants(subject), subject }
}

function practiceMatchParticipants(text) {
  const pair = text.match(/^([\p{L}\p{N}][\p{L}\p{N} .'’&_-]{0,99}?)\s+(?:vs\.?|versus|against|and)\s+([\p{L}\p{N}][\p{L}\p{N} .'’&_-]{0,99})$/iu)
  return pair ? [pair[1].trim(), pair[2].trim()] : null
}

export const PRACTICE_MATCH_NEEDED = 'Which match? Choose a match in SimStar or give me both participants.'

export function practiceChatIntent(value, history) {
  const direct = practiceChatRequest(value)
  if (direct || !Array.isArray(history)) return direct
  const [request, reply] = history.slice(-2)
  if (request?.role !== 'user' || reply?.role !== 'model' ||
      !String(reply.content || '').startsWith('Which match?')) return null
  const prior = practiceChatRequest(request.content)
  const subject = String(value || '').trim().replace(/[?.]$/, '')
  const teams = practiceMatchParticipants(subject)
  return prior && teams ? { ...prior, subject, teams } : null
}

export function practiceFixtureId(value, sport = 'football') {
  const raw = String(value ?? '').trim()
  if (sport === 'ultimate') {
    const id = raw.replace(/^(?:ultimate_)?fcpro_|^eafc_/i, '').toLowerCase()
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? id : null
  }
  const prefix = sport === 'football' ? 'bsd_' : sport + '_'
  const id = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
  return /^[1-9]\d{0,11}$/.test(id) ? id : null
}

export async function practiceMarketId(authority, fixture, sport = 'football', question = '') {
  const id = practiceFixtureId(fixture, sport)
  if (!id) throw new Error('A football fixture is required')
  const input = new TextEncoder().encode(`simstar:forecastr:v1:${authority}:${sport}:${id}${question ? `:${question}` : ''}`)
  const digest = new DataView(await crypto.subtle.digest('SHA-256', input))
  return digest.getUint32(0) * 65536 + digest.getUint16(4)
}

export function practiceOutcome(score, now, kickoff, cancelled = false) {
  if (!Number.isFinite(kickoff) || now < kickoff) return null
  if (cancelled || now >= kickoff + PRACTICE_RESULT_WINDOW_MS) return 'no'
  if (score?.winner_side === 'home' || score?.winner_side === 'away') return score.winner_side === 'home' ? 'yes' : 'no'
  if (Number.isSafeInteger(score?.home_score) && score.home_score >= 0
    && Number.isSafeInteger(score?.away_score) && score.away_score >= 0) {
    return score.home_score > score.away_score ? 'yes' : 'no'
  }
  return null
}
