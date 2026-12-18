const DIACRITICS: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => DIACRITICS[c] ?? c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

/** Toleruje brak polskich znaków, wielkość liter, drobne literówki i proste odmiany. */
export function isGuessCorrect(guess: string, word: string): boolean {
  const g = normalize(guess).replace(/ /g, '')
  const w = normalize(word).replace(/ /g, '')
  if (!g) return false
  if (g === w) return true
  const tolerance = w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0
  if (levenshtein(g, w) <= tolerance) return true
  if (w.length >= 5 && Math.abs(g.length - w.length) <= 2 && g.startsWith(w.slice(0, w.length - 1))) return true
  return false
}

/** Czy podpowiedź zdradza hasło wprost (zawiera je albo jego rdzeń). */
export function clueRevealsWord(clue: string, word: string): boolean {
  const c = normalize(clue).replace(/ /g, '')
  if (!c) return false
  if (isGuessCorrect(clue, word)) return true
  return normalize(word)
    .split(' ')
    .filter((part) => part.length >= 4)
    .some((part) => c.includes(part.slice(0, Math.max(4, part.length - 2))))
}
