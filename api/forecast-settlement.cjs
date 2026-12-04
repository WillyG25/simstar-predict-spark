'use strict'

const drawStages = require('../shared/forecastr-draw-stages.json')
const nflPostseason = new RegExp(drawStages.nflPostseason, 'i')
const nflLeague = new RegExp(drawStages.nflLeague, 'i')
const fcProGroup = new RegExp(drawStages.fcProGroup, 'i')
const fcProDecider = new RegExp(drawStages.fcProDecider, 'i')
const NON_RESULT_STATUSES = new Set([
  'cancelled', 'canceled', 'abandoned', 'void', 'removed', 'unplayed',
  'walkover', 'walk_over', 'wo', 'w/o', 'retired', 'retirement', 'ret', 'withdrawn', 'awarded',
])

function resultStatus(raw) {
  return String(raw?.status || raw?.state || raw?.match_status || raw?.race_stage || raw?.period || '')
    .trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function isNonResult(raw) {
  return raw?.is_walkover === true || raw?.is_retired === true
    || NON_RESULT_STATUSES.has(resultStatus(raw))
    || NON_RESULT_STATUSES.has(resultStatus({ status: raw?.bsd_status }))
}

function isHockeyShootout(raw) {
  return raw?.is_shootout === true || resultStatus(raw) === 'after_shootout'
}

function isFinalSportResult(raw) {
  return !isNonResult(raw) && [
    'finished', 'complete', 'completed', 'ended', 'resulted', 'result', 'closed',
    'ft', 'aet', 'pen', 'ap', 'final', 'after_penalties', 'after_extra_time', 'after_shootout',
  ].includes(resultStatus(raw))
}

function isNflPostseason(stage, seasonType, week) {
  return Number(seasonType) === 3
    || nflPostseason.test(stage || '')
    || (seasonType == null && !nflLeague.test(stage || '') && Number(week) >= 19)
}

function sportPickAllowsDraw(sport, event = {}, matchweek) {
  const stage = String(event.stage || event.round_label || event.stage_name || event.season_label || '')
  if (sport === 'football') return true
  if (sport === 'nfl') {
    const week = event.week?.number ?? event.week ?? matchweek
    return !isNflPostseason(stage, event.season_type, week)
      && ([1, 2].includes(Number(event.season_type)) || nflLeague.test(stage) || (Number(week) > 0 && Number(week) <= 18))
  }
  if (sport === 'csgo' || sport === 'cs2') {
    const bestOf = Number(event.best_of ?? event.bestOf ?? event.series_length)
    return Number.isInteger(bestOf) && bestOf > 0 && bestOf % 2 === 0
  }
  const fcStage = [event.stage, event.round_label].filter(Boolean).join(' ')
  return ['eafc', 'ultimate'].includes(sport) && fcProGroup.test(fcStage) && !fcProDecider.test(fcStage)
}

/** A provider can mark a match finished before its final score is refreshed.
 * Never teach a decisive-match model from a tied/incomplete series snapshot. */
function validatedSportFinalScore(sport, raw, home, away, officialWinner) {
  if (isNonResult(raw)) return null
  if (![home, away].every(value => typeof value === 'number' || (typeof value === 'string' && value.trim()))) return null
  home = Number(home); away = Number(away)
  if (![home, away].every(value => Number.isSafeInteger(value) && value >= 0)) return null
  if (home === away && ['hockey', 'eafc', 'ultimate'].includes(sport)) {
    if (['home', 'away'].includes(officialWinner)) return { home_score: home, away_score: away, winner_side: officialWinner }
    if (!sportPickAllowsDraw(sport, raw)) return null
  }
  if (home === away && (['tennis','padel','darts','basketball'].includes(sport)
    || (sport === 'nfl' && isNflPostseason(raw?.stage ?? raw?.season_label, raw?.season_type, raw?.week?.number ?? raw?.week)))) return null
  if (['tennis', 'padel', 'darts'].includes(sport)) {
    const bestOf = sport === 'darts'
      ? Number(Number(raw?.best_of_sets) > 1 ? raw.best_of_sets : raw?.best_of_legs ?? raw?.best_of)
      : Number(raw?.best_of ?? raw?.bestOf ?? raw?.best_of_sets)
    if (Number.isInteger(bestOf) && bestOf > 0 && bestOf % 2 === 1 && Math.max(home, away) !== Math.ceil(bestOf / 2)) return null
  }
  if (sport === 'csgo' || sport === 'cs2') {
    const bestOf = Number(raw?.best_of ?? raw?.bestOf ?? raw?.series_length)
    // Without a confirmed series format, a tied score is not a confirmed draw.
    if (home === away && (!Number.isInteger(bestOf) || bestOf <= 0 || bestOf % 2 !== 0)) return null
    if (Number.isInteger(bestOf) && bestOf > 0) {
      const target = Math.ceil(bestOf / 2)
      if (bestOf % 2 === 1 && (Math.max(home,away) !== target || Math.min(home,away) >= target)) return null
      if (bestOf % 2 === 0 && home + away !== bestOf) return null
    }
  }
  return { home_score: home, away_score: away }
}
module.exports = { isFinalSportResult, isHockeyShootout, isNonResult, sportPickAllowsDraw, validatedSportFinalScore }
