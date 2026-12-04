import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { executablePracticeQuote, practiceTradingOpen, PRACTICE_AGENT_CREDITS } from '../../shared/forecastr-devnet.mjs'
import type { PracticeMatchParticipants } from '../lib/practiceTypes'
import {
  readPracticeWallet, loadPracticeMarket, preparePracticeOrder, confirmPracticeOrder,
  rememberPracticeMatch, practiceExplorer,
} from '../lib/forecastrDevnet'

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export function ForecastrMarketScout({ authority, sport, fixtures }: {
  authority: string
  sport: string
  fixtures: Array<PracticeMatchParticipants & { id: string; title: string; homeProbability: number }>
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [execution, setExecution] = useState(false)
  const [signature, setSignature] = useState('')
  const running = useRef(false)
  const active = useRef(false)
  const [results, setResults] = useState<Array<{ id: string; title: string; side: 'yes' | 'no'; edge: number }>>([])
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  return (
    <section className="gd-card" aria-label="Agent market search">
      <h2 className="gd-card-title">Agent market search</h2>
      <p className="gd-explain">Compare up to three open pools using Forecastr estimates and quotes for five test credits.</p>
      <label className="gd-practice-field">
        <span><input type="checkbox" checked={execution} disabled={busy} onChange={event => setExecution(event.target.checked)} /> Let the agent place one Devnet order if it finds a positive edge</span>
      </label>
      <button type="button" className="gd-btn" disabled={busy} onClick={async () => {
        if (running.current) return
        running.current = true
        setBusy(true)
        setResults([])
        setMessage('')
        setSignature('')
        let submitted = false
        try {
          const wallet = readPracticeWallet()
          if (!wallet) { setMessage('Start free practice on an open market first.'); return }
          const candidates = await Promise.allSettled(fixtures.slice(0, 3).map(async fixture => {
            const market = await loadPracticeMarket(authority, fixture.id, sport)
            if (!market || !practiceTradingOpen(market.account.resolved, market.account.endTs.toNumber() * 1000)) return []
            const quotes = await Promise.allSettled((['yes', 'no'] as const).map(side => preparePracticeOrder(market, wallet, side, PRACTICE_AGENT_CREDITS)))
            return quotes.flatMap(quote => {
              if (quote.status !== 'fulfilled') return []
              const { side, shares } = quote.value
              const probability = side === 'yes' ? fixture.homeProbability / 100 : 1 - fixture.homeProbability / 100
              return [{ id: fixture.id, title: fixture.title, fixture, side, edge: probability * shares - PRACTICE_AGENT_CREDITS,
                minimumEdge: probability * quote.value.minOutput / 1_000_000 - PRACTICE_AGENT_CREDITS, quote: quote.value, market }]
            })
          }))
          const ranked = candidates.flatMap(item => item.status === 'fulfilled' ? item.value : [])
            .filter(item => item.edge > 0).sort((a, b) => b.edge - a.edge)
          if (!active.current) return
          setResults(ranked)
          if (!ranked.length) { setMessage('No positive edge found in the available quotes.'); return }
          if (!execution) return
          const candidate = executablePracticeQuote(ranked)
          if (!candidate) { setMessage('The quotes no longer meet the execution limit.'); return }
          submitted = true
          setSignature(await confirmPracticeOrder(candidate.market, wallet, candidate.quote))
          const { id, title, homeTeam, awayTeam, homeTeamId, awayTeamId, homePortrait, awayPortrait } = candidate.fixture
          rememberPracticeMatch({ id, title, homeTeam, awayTeam, homeTeamId, awayTeamId, homePortrait, awayPortrait, sport, path: `/gameday/${id}?sport=${sport}` }, wallet, candidate.side)
          setMessage(`Agent placed a ${PRACTICE_AGENT_CREDITS}-credit practice order on ${candidate.side === 'yes' ? 'Yes' : 'No'} for ${candidate.title}.`)
        } catch {
          setMessage(submitted ? 'The order could not be confirmed. Check your positions before running another task.' : 'Couldn’t check the pools right now.')
        } finally {
          setExecution(false)
          setBusy(false)
          running.current = false
        }
      }}>{busy ? 'Checking pools…' : execution ? 'Run and allow one order' : 'Assign agent to find a market'}</button>
      {message && <p className="gd-muted" role="status">{message}</p>}
      {signature && <a className="gd-btn" href={practiceExplorer('tx', signature)} target="_blank" rel="noreferrer">View transaction</a>}
      {results.map(row => <Link key={`${row.id}:${row.side}`} className="gd-pos-row gd-practice-position"
        to={`/gameday/${row.id}?sport=${sport}&side=${row.side}`}>
        <strong>{row.title}</strong><span>{row.side === 'yes' ? 'Yes' : 'No'}, +{numberFormat.format(row.edge)} expected test credits</span>
      </Link>)}
    </section>
  )
}
