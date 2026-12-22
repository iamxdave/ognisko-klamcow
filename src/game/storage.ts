import { defaultSettings, initialState } from './engine'
import type { GameState } from './types'
import { parseSkin, type Skin } from './look'
import { ALL_CATEGORY_IDS } from './words'

const STORAGE_KEY = 'ognisko-klamcow:state:v1'

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return initialState()
    const parsed = { ...initialState(), ...JSON.parse(raw) } as GameState
    // zapis sprzed wersji językowych: dołącz kategorie, które wtedy nie istniały
    const legacy = !parsed.settings || !('lang' in parsed.settings)
    parsed.settings = { ...defaultSettings, ...parsed.settings }
    if (legacy) parsed.settings.categories = [...new Set([...parsed.settings.categories, ...ALL_CATEGORY_IDS.filter((id) => id === 'swiat' || id === 'codzienne')])]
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

const SKIN_KEY = 'ognisko-klamcow:skin'

/** Wygląd ustawiony online na tym urządzeniu — proponowany serwerowi przy dołączaniu do kolejnego pokoju. */
export function loadSkin(): Skin | undefined {
  try {
    return parseSkin(JSON.parse(localStorage.getItem(SKIN_KEY) ?? 'null')) ?? undefined
  } catch {
    return undefined
  }
}

export function saveSkin(skin: Skin) {
  try {
    localStorage.setItem(SKIN_KEY, JSON.stringify(skin))
  } catch {
    /* brak miejsca / tryb prywatny */
  }
}
