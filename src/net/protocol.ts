import type { Action, GameState } from '../game/types'
import type { Skin } from '../game/look'

export type ClientMsg =
  | { t: 'hello'; clientId: string; name: string; skin?: Skin }
  | { t: 'action'; action: Action }

export interface RoomView {
  code: string
  state: GameState
  /** Twój id gracza w pokoju */
  you: string | null
  hostId: string | null
  /** gracze z aktywnym połączeniem */
  online: string[]
}

export type ServerMsg = ({ t: 'state' } & RoomView) | { t: 'error'; message: string; fatal?: boolean }

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5

export function randomRoomCode(): string {
  let s = ''
  const buf = new Uint32Array(CODE_LENGTH)
  crypto.getRandomValues(buf)
  for (const n of buf) s += ALPHABET[n % ALPHABET.length]
  return s
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((ch) => ALPHABET.includes(ch))
    .join('')
    .slice(0, CODE_LENGTH)
}

export function cleanName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
}
