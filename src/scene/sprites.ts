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

function mirror(half: string[], map: Record<string, string> = { l: 'd' }): string[] {
  return half.map((h) => h + [...h].reverse().map((ch) => map[ch] ?? ch).join(''))
}

// Prosta zakapturzona postać 14×18. Lewa połowa, prawa to lustro: strona "l" jest oświetlona ogniskiem.
const BODY_FRONT = mirror([
  '....ooo',
  '...olcc',
  '..olccc',
  '..olcss',
  '.olcsss',
  '.olcsss',
  '.ollcss',
  '.olllcc',
  'ollcccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'oldcccc',
  '.oddddd',
  '..obo..',
  '..ooo..',
])
const BODY_BACK = mirror([
  '....ooo',
  '...olcc',
  '..olccc',
  '..olccc',
  '.olcccc',
  '.olcccc',
  '.ollccc',
  '.olllcc',
  'ollcccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'olccccc',
  'oldcccc',
  '.oddddd',
  '..obo..',
  '..ooo..',
])

export const SPRITE_W = 14
export const SPRITE_H = 18
/** zapas wokół postaci na czapkę i rekwizyty */
const PADX = 4
const PADY = 6
/** wymiary płótna postaci; rysuj je w (x - ANCHOR_X, y - CANVAS_H), wtedy stopy stoją w y */
export const CANVAS_W = SPRITE_W + PADX * 2
export const CANVAS_H = SPRITE_H + PADY
export const ANCHOR_X = PADX + 7
/** oczy (piksel górny, oko ma 2 px wysokości) w płótnie postaci; symetryczne, więc działają też po odbiciu */
export const EYES: [number, number][] = [
  [PADX + 5, PADY + 4],
  [PADX + 8, PADY + 4],
]

/** 12 rekwizytów na 12 kolorów: kolory graczy są unikalne, więc rekwizyty też się nie powtarzają. */
export const PROPS = ['szalik', 'czapka', 'latarenka', 'kubek', 'pianka', 'plecak', 'koszyk', 'gitara', 'kapelusz', 'kijek', 'koc', 'wianek'] as const
export type Prop = (typeof PROPS)[number]
export const propFor = (color: number): Prop => PROPS[color % PROPS.length]
/** kolor dodatku (szalik, czapka, kubek, koc…) dobrany do koloru peleryny tak, żeby się odróżniał */
const ACCENTS = ['#e8e0cc', '#3f8fd9', '#e8c24a', '#d9503f', '#e8e0cc', '#e8c24a', '#e8e0cc', '#e8c24a', '#e8c24a', '#e8e0cc', '#d9503f', '#e8c24a']
/** środek światła latarenki w płótnie postaci (przed odbiciem) */
export const LANTERN = { x: PADX + 14, y: PADY + 12 }

interface PropArt {
  rows: string[]
  dx: number
  dy: number
}
function propArt(p: Prop, view: 'front' | 'back'): PropArt[] {
  const december = new Date().getMonth() === 11
  switch (p) {
    case 'szalik':
      return view === 'front'
        ? [{ rows: ['oaaaaaaaaaao', '.oaaaaaaaao.', '.......oao..', '.......oao..', '.......ooo..'], dx: 1, dy: 7 }]
        : [{ rows: ['oaaaaaaaaaao', '.oaaaaaaaao.', '..oao.......', '..oao.......', '..ooo.......'], dx: 1, dy: 7 }]
    case 'czapka':
      return december
        ? [{ rows: ['..........ww', '........oowo', '......orro..', '....orrrro..', '..owwwwwwwo.'], dx: 1, dy: -4 }]
        : [{ rows: ['.....pp.....', '....oaao....', '...oaaaao...', '..oAAAAAAo..'], dx: 1, dy: -3 }]
    case 'latarenka':
      return [{ rows: ['.oo.', 'o..o', 'oooo', 'oyyo', 'oYyo', 'oooo'], dx: 12, dy: 8 }]
    case 'kubek':
      return view === 'front' ? [{ rows: ['.w..', '..w.', 'ooo.', 'omoo', 'omoo', 'ooo.'], dx: 9, dy: 7 }] : []
    case 'pianka':
      return [{ rows: ['WW......', 'WWo.....', '...o....', '....o...', '.....o..', '......o.'], dx: -4, dy: 5 }]
    case 'plecak':
      return view === 'front'
        ? [
            // szelki i góra plecaka wystająca zza ramion
            { rows: ['.oo......oo.', 'oBBo....oBBo'], dx: 1, dy: 6 },
            { rows: ['N......N', 'N......N', 'N......N', 'N......N', 'N......N'], dx: 3, dy: 8 },
          ]
        : [{ rows: ['.oooooo.', 'oBBBBBBo', 'oBNNNNBo', 'oBBBBBBo', 'oBBBBBBo', '.oooooo.'], dx: 3, dy: 8 }]
    case 'koszyk':
      return [{ rows: ['.oooo.', 'o....o', 'oRwRRo', 'oBBBBo', 'oBNBNo', '.oooo.'], dx: 9, dy: 9 }]
    case 'gitara':
      return view === 'front'
        ? [
            { rows: ['oo', 'No', 'No', 'No'], dx: 11, dy: 1 },
            { rows: ['......S', '.....S.', '....S..', '...S...', '..S....', '.S.....'], dx: 3, dy: 8 },
          ]
        : [{ rows: ['..oo..', '..No..', '..No..', '..No..', '.oBBo.', 'oBBBBo', 'oBkBBo', 'oBBBBo', '.oooo.'], dx: 4, dy: 3 }]
    case 'kapelusz':
      return [{ rows: ['.....oooo.....', '....oHHHHo....', '...ohhhhhho...', 'ooHHHHHHHHHHoo'], dx: 0, dy: -3 }]
    case 'kijek':
      return [{ rows: ['oo', 'NN', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'oo'], dx: 13, dy: 1 }]
    case 'koc':
      return view === 'front'
        ? [{ rows: ['oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', 'oKa........aKo', 'oa..........ao'], dx: 0, dy: 7 }]
        : [{ rows: ['oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', 'oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', '.oooooooooooo.'], dx: 0, dy: 7 }]
    case 'wianek':
      return [{ rows: ['.Y.R.W.Y.', 'gGgGgGgGg'], dx: 2, dy: -1 }]
  }
}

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
  b: string
}

function palette(base: string, back = false): Pal {
  return {
    o: '#05060a',
    c: shade(base, back ? 0.82 : 1),
    l: shade(base, back ? 1.05 : 1.25),
    d: shade(base, back ? 0.5 : 0.62),
    s: '#0a0a10',
    b: '#2a1d16',
  }
}

/** Forma potwora: ujawniony impostor rośnie, ma rogi, zęby i pazury. Lewa połowa, prawa to lustro. */
const MONSTER_HALF = [
  '..o.......',
  '..oh......',
  '...oh.....',
  '...ohh..oo',
  '....ohhocc',
  '.....occcc',
  '....occsss',
  '...occssss',
  '...occssss',
  '...occswsw',
  '..occcssss',
  '.occcccccc',
  'occccccccc',
  'occlcccccc',
  'oclllccccc',
  'oclhcccccc',
  'ochhcccccd',
  'ohhccccccd',
  'ohccccccdc',
  'occcccccdc',
  'occccccdcc',
  'ocdccccdcc',
  'ocdcccdccc',
  '.oddoddodd',
  '.o.o.oo.o.',
]
const MONSTER_BODY = MONSTER_HALF.map((h) => h + [...h].reverse().join(''))
export const MONSTER_W = 20
export const MONSTER_H = MONSTER_BODY.length
/** piksele oczu potwora w jego sprite */
export const MONSTER_EYES: [number, number][] = [
  [7, 7],
  [8, 7],
  [11, 7],
  [12, 7],
]
const MONSTER_PAL = { o: '#6a0a18', c: '#22101a', l: '#4a2234', d: '#0e0609', s: '#000000', w: '#efe6d4', h: '#8a1a2a' }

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

export function monsterSprite(): HTMLCanvasElement {
  let c = cache.get('monster')
  if (!c) {
    c = paint(MONSTER_BODY, MONSTER_PAL, MONSTER_W, MONSTER_H)
    cache.set('monster', c)
  }
  return c
}

function blit(g: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, ox: number, oy: number) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]]
      if (!col) continue
      g.fillStyle = col
      g.fillRect(ox + x, oy + y, 1, 1)
    }
  })
}

/** Postać z rekwizytem, bez oczu (oczy rysuje scena, bo mrugają). */
export function spriteFor(color: number, view: 'front' | 'back' = 'front'): HTMLCanvasElement {
  const key = `alive:${color}:${view}`
  let c = cache.get(key)
  if (!c) {
    const base = COLORS[color % COLORS.length].base
    c = makeCanvas(CANVAS_W, CANVAS_H)
    const g = c.getContext('2d')!
    blit(g, view === 'front' ? BODY_FRONT : BODY_BACK, palette(base, view === 'back') as unknown as Record<string, string>, PADX, PADY)
    const accent = ACCENTS[color % ACCENTS.length]
    const pal: Record<string, string> = {
      o: '#05060a',
      a: accent,
      A: shade(accent, 0.7),
      p: '#f4f0e6',
      r: '#c8202a',
      w: '#f4f0e6',
      W: '#fff4e6',
      y: '#ffd34d',
      Y: '#fff6c2',
      m: accent,
      B: '#6b4a2e',
      N: '#8a6440',
      S: '#4a3424',
      R: '#c8302a',
      k: '#1a120c',
      H: '#7a5a36',
      h: accent,
      K: shade(accent, 0.55),
      G: '#3f7a2e',
      g: '#2a5420',
    }
    const prop = propFor(color)
    if (prop === 'pianka') pal.o = '#6b4a2a' // kijek
    if (prop === 'kubek') pal.w = 'rgba(220,230,240,0.55)' // para
    for (const art of propArt(prop, view)) blit(g, art.rows, pal, PADX + art.dx, PADY + art.dy)
    cache.set(key, c)
  }
  return c
}

export function deadSpriteFor(color: number): HTMLCanvasElement {
  const key = `dead:${color}`
  let c = cache.get(key)
  if (!c) {
    const base = COLORS[color % COLORS.length].base
    c = paint(BODY_FRONT, palette(shade(base, 0.55)) as unknown as Record<string, string>, SPRITE_W, SPRITE_H, true)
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

/** Mały obrazek postaci do list i paneli (proporcje 2:3). */
export function avatarUrl(color: number): string {
  let u = urlCache.get(color)
  if (!u) {
    const src = spriteFor(color)
    const S = 4
    const cw = 16
    const ch = 24
    const sx = PADX - 1
    const sy = CANVAS_H - ch
    const cv = makeCanvas(cw * S, ch * S)
    const g = cv.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.drawImage(src, sx, sy, cw, ch, 0, 0, cw * S, ch * S)
    g.fillStyle = '#e9f1ff'
    for (const [x, y] of EYES) g.fillRect((x - sx) * S, (y - sy) * S, S, S * 2)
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
