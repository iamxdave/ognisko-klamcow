import { EYE_STYLES, HATS, ITEMS, type Look, type Skin } from '../game/look'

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
  '..olchh',
  '.olchss',
  '.olhsss',
  '.olhsss',
  '.ollhss',
  'olllchh',
  'olccccc',
  'olccccc',
  'olccdcc',
  'olccdcc',
  'olcdccc',
  'oldcccc',
  '.oddddd',
  '..obo..',
  '..ooo..',
], { l: 'd', h: 'e' })
const BODY_BACK = mirror([
  '....ooo',
  '...olcc',
  '..olccc',
  '..olccc',
  '.olcccc',
  '.olcccc',
  '.ollccc',
  '.olllcc',
  'olllccc',
  'olccccc',
  'olccdcc',
  'olccdcc',
  'olccdcc',
  'olcdccc',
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
/**
 * Postać na scenie opisuje jedna liczba (klucz pamięci podręcznej): kolor + 12·(1 + czapka + 12·przedmiot + 144·oczy).
 * Sam kolor (0–11) oznacza domyślny zestaw.
 */
const DEF: [number, number][] = [[0, 1], [new Date().getMonth() === 11 ? 2 : 1, 0], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [3, 0], [0, 8], [0, 9], [4, 0]]
export function lookOf(n: number): Look & { color: number } {
  const color = n % 12
  const e = Math.floor(n / 12) - 1
  if (e < 0) return { color, hat: DEF[color][0], item: DEF[color][1], eyes: 0 }
  return { color, hat: e % 12, item: Math.floor(e / 12) % 12, eyes: Math.floor(e / 144) }
}
export const packLook = (l: Look & { color: number }) => l.color + 12 * (1 + l.hat + 12 * l.item + 144 * l.eyes)
export const skinOf = (p: Skin) => (p.look ? packLook({ color: p.color, ...p.look }) : p.color)
export const propFor = (n: number): string => ITEMS[lookOf(n).item]
/** piksele oczu (x, y, wysokość) względem płótna postaci */
export function eyePixels(n: number, fear = false): [number, number, number][] {
  const p = (x: number, y: number, h = 1): [number, number, number] => [PADX + x, PADY + y, h]
  if (fear) return [p(5, 4), p(8, 4)]
  switch (EYE_STYLES[lookOf(n).eyes]) {
    case 'wesole': return [p(4, 6), p(5, 5), p(6, 6), p(7, 6), p(8, 5), p(9, 6)]
    case 'senne': return [p(4, 6), p(5, 6), p(8, 6), p(9, 6)]
    case 'zdziwione': return [p(4, 5, 2), p(5, 5, 2), p(8, 5, 2), p(9, 5, 2)]
    case 'chytre': return [p(4, 5), p(5, 6), p(8, 6), p(9, 5)]
    case 'oczko': return [p(5, 5, 2), p(8, 6), p(9, 6)]
    default: return [p(5, 5, 2), p(8, 5, 2)]
  }
}
/** kolor dodatku (szalik, czapka, kubek, koc…) dobrany do koloru peleryny tak, żeby się odróżniał */
const ACCENTS = ['#e8e0cc', '#3f8fd9', '#e8c24a', '#d9503f', '#e8e0cc', '#e8c24a', '#e8e0cc', '#e8c24a', '#e8c24a', '#e8e0cc', '#d9503f', '#e8c24a']
/** środek światła latarenki w płótnie postaci (przed odbiciem) */
export const LANTERN = { x: PADX + 14, y: PADY + 12 }

function hatArt(h: string, view: 'front' | 'back'): PropArt[] {
  switch (h) {
    case 'czapka': return [{ rows: ['.....pp.....', '....oaao....', '...oaaaao...', '..oaaaaaao..', '..oAAAAAAo..'], dx: 1, dy: -3 }]
    case 'mikolaj': return [{ rows: ['..........ww', '........oowo', '......orro..', '....orrrro..', '..owwwwwwwo.'], dx: 1, dy: -4 }]
    case 'kapelusz': return [{ rows: ['.....oooo.....', '....oHHHHo....', '...ohhhhhho...', 'ooHHHHHHHHHHoo'], dx: 0, dy: -3 }]
    case 'wianek': return [{ rows: ['.Y.R.W.Y.', 'gGgGgGgGg'], dx: 2, dy: 0 }]
    case 'uszka': return [{ rows: ['.o........o.', 'olo......oco', 'olpo....opco', 'olcco..occdo'], dx: 1, dy: -2 }]
    case 'grzybek': return [{ rows: ['....oooo....', '..ooRRRRoo..', '.oRWWRRRWRo.', 'oRRWWRRRRRRo', 'orrrrrRWWrro', '.oooooooooo.'], dx: 1, dy: -4 }]
    case 'sowa': return [{ rows: view === 'front' ? ['.o....o.', '.oBBBBo.', '.oYkYko.', '.oBNNBo.', '.oNBBNo.'] : ['.o....o.', '.oBBBBo.', '.oBBBBo.', '.oBNNBo.', '.oNBBNo.'], dx: 3, dy: -4 }]
    case 'czolowka': return view === 'front' ? [{ rows: ['...oYYo...', 'kkkoyyokkk'], dx: 2, dy: 1 }] : [{ rows: ['kkkkkkkkkk'], dx: 2, dy: 2 }]
    case 'korona': return [{ rows: ['oo..oo..oo', 'oyo.yy.oyo', 'oyyoyyoyyo', 'oYyRyyRyYo'], dx: 2, dy: -3 }]
    case 'listek': return [{ rows: ['...oo...', '..oGGo..', '.oGgGo..', '..oGo...', '...g....'], dx: 3, dy: -4 }]
    case 'kwiatek': return [{ rows: ['.W.', 'WYW', '.W.'], dx: 9, dy: 0 }]
  }
  return []
}
interface PropArt {
  rows: string[]
  dx: number
  dy: number
}
function propArt(p: string, view: 'front' | 'back'): PropArt[] {
  switch (p) {
    case 'szalik':
      return view === 'front'
        ? [{ rows: ['oaaaaaaaaaao', '.oaaaaaaaao.', '.......oao..', '.......oao..', '.......ooo..'], dx: 1, dy: 7 }]
        : [{ rows: ['oaaaaaaaaaao', '.oaaaaaaaao.', '..oao.......', '..oao.......', '..ooo.......'], dx: 1, dy: 7 }]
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
    case 'kijek':
      return [{ rows: ['oo', 'NN', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'No', 'oo'], dx: 13, dy: 1 }]
    case 'koc':
      return view === 'front'
        ? [{ rows: ['oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', 'oKa........aKo', 'oa..........ao'], dx: 0, dy: 7 }]
        : [{ rows: ['oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', 'oKaKaKaKaKaKao', 'oaKaKaKaKaKaKo', '.oooooooooooo.'], dx: 0, dy: 7 }]
  }
  return []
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
  h: string
  e: string
}

function palette(base: string, back = false): Pal {
  return {
    o: '#05060a',
    c: shade(base, back ? 0.82 : 1),
    l: shade(base, back ? 1.05 : 1.25),
    d: shade(base, back ? 0.5 : 0.62),
    s: '#0a0a10',
    b: '#2a1d16',
    h: shade(base, 1.5),
    e: shade(base, 1.12),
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
export function spriteFor(color: number, view: 'front' | 'back' = 'front', breathe = false): HTMLCanvasElement {
  if (breathe) {
    // wdech: tułów z głową unosi się o piksel, stopy zostają na ziemi
    const k = `breathe:${color}:${view}`
    let b = cache.get(k)
    if (!b) {
      const src = spriteFor(color, view)
      b = makeCanvas(CANVAS_W, CANVAS_H)
      const bg = b.getContext('2d')!
      const cut = CANVAS_H - 5
      bg.drawImage(src, 0, 1, CANVAS_W, cut, 0, 0, CANVAS_W, cut)
      bg.drawImage(src, 0, cut, CANVAS_W, 5, 0, cut, CANVAS_W, 5)
      cache.set(k, b)
    }
    return b
  }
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
    const hat = HATS[lookOf(color).hat]
    const own = palette(base, view === 'back')
    if (prop === 'pianka') pal.o = '#6b4a2a' // kijek
    if (prop === 'kubek') pal.w = 'rgba(220,230,240,0.55)' // para
    for (const art of propArt(prop, view)) blit(g, art.rows, pal, PADX + art.dx, PADY + art.dy)
    const hp: Record<string, string> = { ...pal, o: '#05060a', w: '#f4f0e6', l: own.l, c: own.c, d: own.d }
    if (hat === 'uszka') hp.p = '#e8a0a0'
    if (hat === 'sowa') Object.assign(hp, { B: '#a07a52', N: '#d0ac78' })
    if (hat === 'grzybek') Object.assign(hp, { r: '#8f1f20', R: '#c8302a' })
    if (hat === 'czapka' && base === accent) hp.a = '#e8e0cc'
    for (const art of hatArt(hat, view)) blit(g, art.rows, hp, PADX + art.dx, PADY + art.dy)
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
    for (const [x, y, h] of eyePixels(color)) g.fillRect((x - sx) * S, (y - sy) * S, S, S * h)
    u = cv.toDataURL()
    urlCache.set(color, u)
  }
  return u
}

/** Cała postać z zapasem na czapkę i przedmiot (do edytora wyglądu). */
export function fullUrl(n: number, view: 'front' | 'back' = 'front'): string {
  const c = makeCanvas(CANVAS_W, CANVAS_H)
  const g = c.getContext('2d')!
  g.drawImage(spriteFor(n, view), 0, 0)
  g.fillStyle = '#e9f1ff'
  if (view === 'front') for (const [x, y, h] of eyePixels(n)) g.fillRect(x, y, 1, h)
  return c.toDataURL()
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
