export const W = 320
export const H = 180
export const FIRE = { x: 160, y: 122 }

export interface CloakColor {
  name: string
  base: string
}

export const COLORS: CloakColor[] = [
  { name: 'Karmin', base: '#c0392b' },
  { name: 'Bursztyn', base: '#d9822b' },
  { name: 'Miód', base: '#d4b43a' },
  { name: 'Mech', base: '#7fb03a' },
  { name: 'Jodła', base: '#2e8b57' },
  { name: 'Morska', base: '#2a9d8f' },
  { name: 'Lód', base: '#4fb3d9' },
  { name: 'Noc', base: '#3a5bd0' },
  { name: 'Fiolet', base: '#8a4fd6' },
  { name: 'Wrzos', base: '#cc5aa3' },
  { name: 'Kora', base: '#8a5a3b' },
  { name: 'Popiół', base: '#c9c4b8' },
]

const BODY = [
  '....oooo....',
  '...olccco...',
  '..olccccco..',
  '..ocssssco..',
  '..ocesseco..',
  '..ocssssco..',
  '.occcssccco.',
  '.occcccccco.',
  'oclccccccdco',
  'oclccccccdco',
  'oclccccccdco',
  'ocdcccccddco',
  'oclcccccddco',
  '.occccccdco.',
  '.occccccdco.',
  '.oddddddddo.',
  '..ob....bo..',
  '..oo....oo..',
].map((r) => r.padEnd(12, '.').slice(0, 12))

export const SPRITE_W = 12
export const SPRITE_H = 18
/** pozycje oczu w sprite */
export const EYES: [number, number][] = [
  [4, 4],
  [7, 4],
]

const GHOST = ['..ggg..', '.ggggg.', 'gkgggkg', 'ggggggg', 'ggggggg', 'ggggggg', 'g.ggg.g']

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function shade(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex)
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)))
  return `rgb(${m(r)},${m(g)},${m(b)})`
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

interface Pal {
  o: string
  c: string
  l: string
  d: string
  s: string
  e: string
  b: string
}

function palette(base: string): Pal {
  return {
    o: '#05060a',
    c: base,
    l: shade(base, 1.25),
    d: shade(base, 0.62),
    s: '#0a0a10',
    e: '#a9bdd6',
    b: '#2a1d16',
  }
}

export const MONSTER: Pal = {
  o: '#4a0610',
  c: '#1a0e13',
  l: '#2c1620',
  d: '#0b0507',
  s: '#000000',
  e: '#ff2a2a',
  b: '#120a0a',
}

function paint(rows: string[], pal: Record<string, string>, w: number, h: number, rotate = false) {
  const cv = rotate ? makeCanvas(h, w) : makeCanvas(w, h)
  const g = cv.getContext('2d')!
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]]
      if (!col) continue
      g.fillStyle = col
      if (rotate) g.fillRect(h - 1 - y, x, 1, 1)
      else g.fillRect(x, y, 1, 1)
    }
  })
  return cv
}

const cache = new Map<string, HTMLCanvasElement>()

export function spriteFor(color: number | 'monster'): HTMLCanvasElement {
  const key = `alive:${color}`
  let c = cache.get(key)
  if (!c) {
    const pal = color === 'monster' ? MONSTER : palette(COLORS[color % COLORS.length].base)
    c = paint(BODY, pal as unknown as Record<string, string>, SPRITE_W, SPRITE_H)
    cache.set(key, c)
  }
  return c
}

export function deadSpriteFor(color: number): HTMLCanvasElement {
  const key = `dead:${color}`
  let c = cache.get(key)
  if (!c) {
    const base = COLORS[color % COLORS.length].base
    const pal = palette(shade(base, 0.55))
    pal.e = '#1a1a22'
    c = paint(BODY, pal as unknown as Record<string, string>, SPRITE_W, SPRITE_H, true)
    cache.set(key, c)
  }
  return c
}

export function ghostSprite(): HTMLCanvasElement {
  let c = cache.get('ghost')
  if (!c) {
    c = paint(GHOST, { g: '#d6ecff', k: '#1b2a3a' }, 7, 7)
    cache.set('ghost', c)
  }
  return c
}

const urlCache = new Map<number, string>()

/** Mały obrazek postaci do list i paneli. */
export function avatarUrl(color: number): string {
  let u = urlCache.get(color)
  if (!u) {
    const src = spriteFor(color)
    const cv = makeCanvas(SPRITE_W * 4, SPRITE_H * 4)
    const g = cv.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.drawImage(src, 0, 0, cv.width, cv.height)
    g.fillStyle = '#e9f1ff'
    for (const [x, y] of EYES) g.fillRect(x * 4, y * 4, 4, 4)
    u = cv.toDataURL()
    urlCache.set(color, u)
  }
  return u
}

export function layout(n: number): { x: number; y: number }[] {
  const rx = Math.min(120, 56 + n * 5.5)
  const ry = rx * 0.34
  return Array.from({ length: n }, (_, i) => {
    const a = Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2
    return {
      x: Math.round(FIRE.x + Math.cos(a) * rx),
      y: Math.round(FIRE.y + 4 + Math.sin(a) * ry),
    }
  })
}

export { makeCanvas }
