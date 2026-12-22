import type { Action, GameState, Outcome, Settings, WordCard } from './types'
import { isGuessCorrect } from './text'
import { ALL_CATEGORY_IDS, categoriesFor, customCategory } from './words'

export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 12

export const defaultSettings: Settings = {
  rounds: 2,
  hintMode: 'category',
  voteMode: 'secret',
  lastChance: true,
  categories: ALL_CATEGORY_IDS,
  lang: 'pl',
  customWords: [],
}

export function initialState(): GameState {
  return {
    phase: 'lobby',
    players: [],
    settings: defaultSettings,
    card: null,
    impostorId: null,
    order: [],
    round: 1,
    totalRounds: defaultSettings.rounds,
    turn: 0,
    cluesDone: false,
    clues: [],
    revealIndex: 0,
    revealOpen: false,
    ready: [],
    votes: {},
    eliminatedId: null,
    outcome: null,
    usedWords: [],
    gameNo: 0,
  }
}

/**
 * Losowanie odbywa się tutaj (poza reducerem), żeby reducer był czysty i deterministyczny.
 * Dzięki temu w trybie online ten sam reducer może działać na serwerze i u klientów.
 */
export function createStartAction(s: GameState, rand: () => number = Math.random): Action | null {
  if (s.players.length < MIN_PLAYERS) return null
  const lang = s.settings.lang ?? 'pl'
  const custom = customCategory(s.settings.customWords ?? [], lang)
  const all = custom ? [...categoriesFor(lang), custom] : categoriesFor(lang)
  const cats = all.filter((c) => s.settings.categories.includes(c.id))
  const pool: WordCard[] = (cats.length ? cats : categoriesFor(lang)).flatMap((c) => c.words)
  const fresh = pool.filter((w) => !s.usedWords.includes(w.word))
  const from = fresh.length ? fresh : pool
  const card = from[Math.floor(rand() * from.length)]
  const impostor = s.players[Math.floor(rand() * s.players.length)]
  const start = Math.floor(rand() * s.players.length)
  const ids = s.players.map((p) => p.id)
  const order = [...ids.slice(start), ...ids.slice(0, start)]
  return { type: 'start', card, impostorId: impostor.id, order }
}

function finish(s: GameState, outcome: Outcome): GameState {
  const players = s.players.map((p) => {
    const isImp = p.id === s.impostorId
    let bonus = 0
    if (outcome.winner === 'crew' && !isImp) bonus = 1
    if (outcome.winner === 'impostor' && isImp) bonus = outcome.reason === 'guessRight' ? 3 : 2
    return bonus ? { ...p, score: p.score + bonus } : p
  })
  return { ...s, players, outcome, phase: 'ending' }
}

function resolveVotes(s: GameState, votes: Record<string, string>): GameState {
  const tally: Record<string, number> = {}
  for (const target of Object.values(votes)) tally[target] = (tally[target] ?? 0) + 1
  const max = Math.max(0, ...Object.values(tally))
  const top = Object.keys(tally).filter((id) => tally[id] === max)
  const next = { ...s, votes }
  if (top.length !== 1) return finish(next, { winner: 'impostor', reason: 'tie', eliminatedId: null })
  const eliminatedId = top[0]
  if (eliminatedId === s.impostorId) {
    if (s.settings.lastChance) return { ...next, eliminatedId, phase: 'lastChance' }
    return finish({ ...next, eliminatedId }, { winner: 'crew', reason: 'impostorCaught', eliminatedId })
  }
  return finish({ ...next, eliminatedId }, { winner: 'impostor', reason: 'innocentVoted', eliminatedId })
}

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'addPlayer': {
      if ((s.phase !== 'lobby' && s.phase !== 'results') || s.players.length >= MAX_PLAYERS) return s
      return { ...s, players: [...s.players, { id: a.id, name: a.name, color: a.color, ...(a.look && { look: a.look }), score: 0 }] }
    }
    case 'removePlayer':
      if (s.phase !== 'lobby' && s.phase !== 'results') return s
      return { ...s, players: s.players.filter((p) => p.id !== a.id) }
    case 'renamePlayer':
      return { ...s, players: s.players.map((p) => (p.id === a.id ? { ...p, name: a.name } : p)) }
    case 'look': {
      if (s.phase !== 'lobby' && s.phase !== 'results') return s
      if (s.players.some((p) => p.id !== a.id && p.color === a.skin.color)) return s
      return { ...s, players: s.players.map((p) => (p.id === a.id ? { ...p, color: a.skin.color, look: a.skin.look } : p)) }
    }
    case 'movePlayer': {
      if (s.phase !== 'lobby') return s
      const i = s.players.findIndex((p) => p.id === a.id)
      const j = i + a.dir
      if (i < 0 || j < 0 || j >= s.players.length) return s
      const players = [...s.players]
      ;[players[i], players[j]] = [players[j], players[i]]
      return { ...s, players }
    }
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'start': {
      if (s.players.length < MIN_PLAYERS) return s
      if (s.phase !== 'lobby' && s.phase !== 'results') return s
      return {
        ...s,
        phase: 'reveal',
        card: a.card,
        impostorId: a.impostorId,
        order: a.order,
        round: 1,
        totalRounds: s.settings.rounds,
        turn: 0,
        cluesDone: false,
        clues: [],
        revealIndex: 0,
        revealOpen: false,
        ready: [],
        votes: {},
        eliminatedId: null,
        outcome: null,
        usedWords: [...s.usedWords, a.card.word].slice(-150),
        gameNo: s.gameNo + 1,
      }
    }
    case 'revealOpen':
      return s.phase === 'reveal' ? { ...s, revealOpen: true } : s
    case 'revealNext': {
      if (s.phase !== 'reveal') return s
      if (s.revealIndex + 1 >= s.players.length) return { ...s, phase: 'clues', revealOpen: false }
      return { ...s, revealIndex: s.revealIndex + 1, revealOpen: false }
    }
    case 'revealReady': {
      if (s.phase !== 'reveal' || s.ready.includes(a.playerId)) return s
      const ready = [...s.ready, a.playerId]
      if (s.players.every((p) => ready.includes(p.id))) return { ...s, ready, phase: 'clues' }
      return { ...s, ready }
    }
    case 'clue': {
      if (s.phase !== 'clues' || s.cluesDone) return s
      const text = a.text?.trim() || null
      const clue = { id: s.clues.length + 1, playerId: s.order[s.turn], text, round: s.round }
      let turn = s.turn + 1
      let round = s.round
      let cluesDone = false
      if (turn >= s.order.length) {
        turn = 0
        if (round >= s.totalRounds) cluesDone = true
        else round++
      }
      return { ...s, clues: [...s.clues, clue], turn, round, cluesDone }
    }
    case 'extraRound':
      if (s.phase !== 'clues' || !s.cluesDone) return s
      return { ...s, cluesDone: false, totalRounds: s.totalRounds + 1, round: s.round + 1, turn: 0 }
    case 'startVoting':
      if (s.phase !== 'clues') return s
      return { ...s, phase: 'voting', votes: {} }
    case 'vote': {
      if (s.phase !== 'voting' || a.voterId === a.targetId) return s
      const votes = { ...s.votes, [a.voterId]: a.targetId }
      if (Object.keys(votes).length >= s.players.length) return resolveVotes(s, votes)
      return { ...s, votes }
    }
    case 'forceVotes':
      if (s.phase !== 'voting' || Object.keys(s.votes).length === 0) return s
      return resolveVotes(s, s.votes)
    case 'openVote':
      if (s.phase !== 'voting') return s
      return resolveVotes(s, { __group: a.targetId })
    case 'impostorGuess': {
      if ((s.phase !== 'clues' && s.phase !== 'voting') || a.playerId !== s.impostorId || !s.card) return s
      const right = isGuessCorrect(a.guess, s.card.word)
      return finish(s, {
        winner: right ? 'impostor' : 'crew',
        reason: right ? 'guessRight' : 'guessWrong',
        eliminatedId: null,
        guess: a.guess.trim(),
      })
    }
    case 'lastChanceGuess': {
      if (s.phase !== 'lastChance' || !s.card) return s
      const right = isGuessCorrect(a.guess, s.card.word)
      return finish(s, {
        winner: right ? 'impostor' : 'crew',
        reason: right ? 'lastChanceRight' : 'lastChanceWrong',
        eliminatedId: s.eliminatedId,
        guess: a.guess.trim(),
      })
    }
    case 'endingDone':
      return s.phase === 'ending' ? { ...s, phase: 'results' } : s
    case 'toLobby':
      return { ...s, phase: 'lobby', revealOpen: false }
    case 'resetScores':
      return { ...s, players: s.players.map((p) => ({ ...p, score: 0 })) }
  }
}
