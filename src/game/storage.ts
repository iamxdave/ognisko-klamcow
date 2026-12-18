import { defaultSettings, initialState } from './engine'
import type { GameState } from './types'

const STORAGE_KEY = 'ognisko-klamcow:state:v1'

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return initialState()
    const parsed = { ...initialState(), ...JSON.parse(raw) } as GameState
    parsed.settings = { ...defaultSettings, ...parsed.settings }
    if (parsed.phase === 'ending') parsed.phase = 'results'
    if (parsed.phase === 'reveal') parsed.revealOpen = false
    return parsed
  } catch {
    return initialState()
  }
}

export function saveState(s: GameState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    /* brak miejsca / tryb prywatny */
  }
}
