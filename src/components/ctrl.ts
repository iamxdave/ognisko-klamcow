import type { Action, GameState } from '../game/types'
import type { NetStatus } from '../net/useRoom'

export interface Net {
  me: string
  hostId: string | null
  online: Set<string>
  code: string
  status: NetStatus
}

/** Wspólny interfejs dla gry lokalnej (useReducer) i online (serwer). */
export interface Ctrl {
  s: GameState
  act: (a: Action) => void
  net: Net | null
}

export const isHost = (c: Ctrl) => !c.net || c.net.me === c.net.hostId
export const isOnline = (c: Ctrl, id: string) => !c.net || c.net.online.has(id)
export const nameOf = (c: Ctrl, id: string | null | undefined) => c.s.players.find((p) => p.id === id)?.name ?? '?'
