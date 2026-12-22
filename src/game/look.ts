/** Wygląd postaci wybierany w lobby. Indeksy trafiają do zapisu i na serwer, więc nowe pozycje dopisuj na końcu list. */
export const COLOR_COUNT = 12
export const HATS = ['brak', 'czapka', 'mikolaj', 'kapelusz', 'wianek', 'uszka', 'grzybek', 'sowa', 'czolowka', 'korona', 'listek', 'kwiatek'] as const
export const ITEMS = ['brak', 'szalik', 'latarenka', 'kubek', 'pianka', 'plecak', 'koszyk', 'gitara', 'kijek', 'koc'] as const
export const EYE_STYLES = ['zwykle', 'wesole', 'senne', 'zdziwione', 'chytre', 'oczko'] as const

export interface Look {
  /** indeks w HATS */
  hat: number
  /** indeks w ITEMS */
  item: number
  /** indeks w EYE_STYLES */
  eyes: number
}
export interface Skin {
  color: number
  /** brak = domyślny zestaw przypisany do koloru */
  look?: Look
}

const index = (v: unknown, n: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : null)

/** Sprawdza wygląd z sieci lub z pamięci przeglądarki; null, gdy cokolwiek jest poza zakresem. */
export function parseSkin(raw: unknown): Skin | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { color?: unknown; look?: Partial<Record<keyof Look, unknown>> }
  const color = index(r.color, COLOR_COUNT)
  if (color === null) return null
  if (!r.look) return { color }
  const hat = index(r.look.hat, HATS.length)
  const item = index(r.look.item, ITEMS.length)
  const eyes = index(r.look.eyes, EYE_STYLES.length)
  return hat === null || item === null || eyes === null ? null : { color, look: { hat, item, eyes } }
}

/** Pierwszy wolny kolor; `want`, jeśli nikt go jeszcze nie ma. */
export function freeColor(players: { color: number }[], want?: number): number {
  const used = new Set(players.map((p) => p.color))
  if (want !== undefined && !used.has(want)) return want
  let c = 0
  while (used.has(c) && c < COLOR_COUNT - 1) c++
  return c
}
