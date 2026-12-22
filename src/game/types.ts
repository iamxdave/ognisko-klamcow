import type { Lang } from '../i18n'
import type { Look, Skin } from './look'

export type Phase = 'lobby' | 'reveal' | 'clues' | 'voting' | 'lastChance' | 'ending' | 'results'
export type HintMode = 'none' | 'category' | 'word'
export type VoteMode = 'secret' | 'open'

export interface Player {
  id: string
  name: string
  color: number
  /** własny wygląd z lobby; brak = domyślny dla koloru */
  look?: Look
  score: number
}

export interface Settings {
  rounds: number
  hintMode: HintMode
  /** tylko na jednym urządzeniu; online każdy zawsze głosuje sam */
  voteMode: VoteMode
  lastChance: boolean
  categories: string[]
  /** język haseł (interfejs każdy wybiera u siebie) */
  lang: Lang
  /** własna lista haseł wklejona przez gospodarza; online inni dostają tylko jej długość */
  customWords: string[]
}

export interface WordCard {
  word: string
  hint: string
  category: string
}

export interface Clue {
  id: number
  playerId: string
  /** null = tura pominięta (przez gospodarza; w starszych zapisach: powiedziana na głos) */
  text: string | null
  round: number
}

export type Winner = 'crew' | 'impostor'
export type Reason =
  | 'impostorCaught'
  | 'innocentVoted'
  | 'tie'
  | 'guessRight'
  | 'guessWrong'
  | 'lastChanceRight'
  | 'lastChanceWrong'

export interface Outcome {
  winner: Winner
  reason: Reason
  eliminatedId: string | null
  guess?: string
}

export interface GameState {
  phase: Phase
  players: Player[]
  settings: Settings
  card: WordCard | null
  impostorId: string | null
  /** kolejność tur (id graczy) */
  order: string[]
  round: number
  totalRounds: number
  turn: number
  cluesDone: boolean
  clues: Clue[]
  revealIndex: number
  revealOpen: boolean
  /** tryb online: kto juz obejrzal karte */
  ready: string[]
  votes: Record<string, string>
  eliminatedId: string | null
  outcome: Outcome | null
  usedWords: string[]
  gameNo: number
}

export type Action =
  | { type: 'addPlayer'; id: string; name: string; color: number; look?: Look }
  | { type: 'removePlayer'; id: string }
  | { type: 'renamePlayer'; id: string; name: string }
  | { type: 'look'; id: string; skin: Skin }
  | { type: 'movePlayer'; id: string; dir: -1 | 1 }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'start'; card: WordCard; impostorId: string; order: string[] }
  | { type: 'revealOpen' }
  | { type: 'revealNext' }
  | { type: 'revealReady'; playerId: string }
  | { type: 'forceVotes' }
  | { type: 'clue'; text: string | null }
  | { type: 'extraRound' }
  | { type: 'startVoting' }
  | { type: 'vote'; voterId: string; targetId: string }
  | { type: 'openVote'; targetId: string }
  | { type: 'impostorGuess'; playerId: string; guess: string }
  | { type: 'lastChanceGuess'; guess: string }
  | { type: 'endingDone' }
  | { type: 'toLobby' }
  | { type: 'resetScores' }
