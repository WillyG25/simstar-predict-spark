export const PRACTICE_PROGRAM: string
export const PRACTICE_COLLATERAL: string
export const PRACTICE_RPC: string
export const DEVNET_SOL_FAUCET: string
export const PRACTICE_FAUCET: string
export const PRACTICE_MIN_DURATION: number
export const PRACTICE_RESULT_WINDOW_MS: number
export const PRACTICE_AGENT_CREDITS: number
export function executablePracticeQuote<T extends { minimumEdge: number; quote: { amount: number; expiresAt: number } }>(ranked: T[], now?: number): T | null
export const PRACTICE_SPORTS: string[]
export function practiceFixtureId(value: unknown, sport?: string): string | null
type PracticeChatIntent = { create: boolean; teams: [string, string] | null; subject: string }
export const PRACTICE_MATCH_NEEDED: string
export function practiceChatRequest(value: unknown): PracticeChatIntent | null
export function practiceChatIntent(value: unknown, history?: { role: string; content: string }[]): PracticeChatIntent | null
export function practiceMarketId(authority: string, fixture: string, sport?: string, question?: string): Promise<number>
export function practiceOutcome(score: { home_score?: number; away_score?: number; winner_side?: 'home' | 'away' } | null, now: number, kickoff: number, cancelled?: boolean): 'yes' | 'no' | null

export const FOOTBALL_PRACTICE_LIVE_MINUTES: number
export function practiceInPlay(sport?: string, question?: string): boolean
export function practiceTradingClose(kickoff: number, sport?: string, question?: string): number
export function practiceMarketName(id: string, sport: string, question?: string): string
export function practiceMarketKickoff(name: unknown, close: number, id: string, sport?: string, question?: string): number
export function practiceTradingOpen(resolved: boolean, close: number, fixtureClosed?: boolean, now?: number): boolean
